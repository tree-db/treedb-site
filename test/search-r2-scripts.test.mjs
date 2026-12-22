import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

test("publish_r2 and gc_r2 validate snapshot IDs, protect immutable keys, recover rollback, and surface delete errors", () => {
  const script = `
import argparse
import io
import json
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, "scripts/search")
import publish_r2
import gc_r2

# 1. Strict snapshot ID validation
assert publish_r2.validate_snapshot_id("snap-2026_12.01") == "snap-2026_12.01"
for bad in ["../escape", "a/b", "a\\\\b", "a%20b", ".hidden", "snap..1", "bad id", ""]:
    try:
        publish_r2.validate_snapshot_id(bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"expected ValueError for {bad!r}")

class ClientErr(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.response = {"Error": {"Code": code}}

class FakeR2:
    def __init__(self):
        self.objects = {}
        self.meta = {}
        self.last_modified = {}
        self.fail_put_keys = set()
        self.delete_errors = []

    def head_object(self, Bucket, Key):
        if Key not in self.objects:
            raise ClientErr("404")
        return {"Metadata": self.meta.get(Key, {})}

    def get_object(self, Bucket, Key):
        if Key not in self.objects:
            raise ClientErr("NoSuchKey")
        return {"Body": io.BytesIO(self.objects[Key])}

    def put_object(self, Bucket, Key, Body, ContentType=None, CacheControl=None, Metadata=None):
        if Key in self.fail_put_keys:
            raise RuntimeError(f"injected failure on {Key}")
        data = Body.read() if hasattr(Body, "read") else Body
        self.objects[Key] = data
        self.meta[Key] = Metadata or {}
        self.last_modified[Key] = datetime.now(timezone.utc)

    def delete_object(self, Bucket, Key):
        self.objects.pop(Key, None)
        self.meta.pop(Key, None)
        self.last_modified.pop(Key, None)

    def list_objects_v2(self, Bucket, Prefix, ContinuationToken=None):
        contents = [
            {"Key": k, "LastModified": self.last_modified.get(k, datetime.now(timezone.utc) - timedelta(hours=72))}
            for k in sorted(self.objects)
            if k.startswith(Prefix)
        ]
        return {"Contents": contents, "IsTruncated": False}

    def delete_objects(self, Bucket, Delete):
        if self.delete_errors:
            return {"Errors": self.delete_errors}
        for item in Delete["Objects"]:
            self.objects.pop(item["Key"], None)
        return {"Deleted": Delete["Objects"]}

fake = FakeR2()
publish_r2.make_r2_client = lambda: fake
gc_r2.make_r2_client = lambda: fake

# 2. Prevent overwriting existing immutable snapshot key with different content
with tempfile.TemporaryDirectory() as tmp:
    p = Path(tmp) / "corpus.json"
    p.write_text('{"v":1}\\n')
    args = argparse.Namespace(bucket="b", prefix="search/v1", source_dir=tmp, snapshot_id="s1", dry_run=False)
    assert publish_r2.publish(args) == 0

    # Idempotent retry with identical content succeeds
    assert publish_r2.publish(args) == 0

    # Different content under same immutable snapshot_id fails
    p.write_text('{"v":2}\\n')
    try:
        publish_r2.publish(args)
    except RuntimeError as exc:
        assert "Refusing to overwrite" in str(exc)
    else:
        raise AssertionError("expected RuntimeError on immutable overwrite")

    # Publish s2
    args2 = argparse.Namespace(bucket="b", prefix="search/v1", source_dir=tmp, snapshot_id="s2", dry_run=False)
    assert publish_r2.publish(args2) == 0

# 3. Interrupted rollback recovers cleanly without losing forward rollback pointer
rb_args = argparse.Namespace(bucket="b", prefix="search/v1", dry_run=False)
fake.fail_put_keys.add("search/v1/previous_snapshot.json")
try:
    publish_r2.rollback(rb_args)
except RuntimeError:
    pass
else:
    raise AssertionError("expected injected rollback interruption")

# Pending record exists and manifest is already rolled back to s1
assert "search/v1/rollback_pending.json" in fake.objects
manifest_mid = json.loads(fake.objects["search/v1/manifest.json"])
assert manifest_mid["snapshot_id"] == "s1"

# Retry rollback completes cleanly and restores previous_snapshot.json -> s2
fake.fail_put_keys.clear()
assert publish_r2.rollback(rb_args) == 0
assert "search/v1/rollback_pending.json" not in fake.objects
prev_after = json.loads(fake.objects["search/v1/previous_snapshot.json"])
assert prev_after["rollback_snapshot_id"] == "s2"

# 4. GC protects rollback_pending.json snapshots and surfaces delete_objects Errors
old_key = "search/v1/snapshots/stale-old/file.bin"
fake.objects[old_key] = b"stale"
fake.last_modified[old_key] = datetime.now(timezone.utc) - timedelta(hours=72)
fake.delete_errors = [{"Key": old_key, "Code": "AccessDenied", "Message": "denied"}]
gc_args = argparse.Namespace(bucket="b", prefix="search/v1", keep_min_age_hours=24.0, apply=True)
try:
    gc_r2.run_gc(gc_args)
except RuntimeError as exc:
    assert "Bulk delete failed" in str(exc)
else:
    raise AssertionError("expected RuntimeError on bulk delete error")

print("OK")
`;
  const out = execFileSync("python3", ["-c", script], { encoding: "utf8" });
  assert.match(out.trim(), /OK$/);
});
