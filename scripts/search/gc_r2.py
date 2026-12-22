#!/usr/bin/env python3
"""Mark-and-sweep GC for unreferenced search snapshots in Cloudflare R2.

Always preserves:
  - <prefix>/manifest.json
  - <prefix>/previous_snapshot.json
  - <prefix>/rollback_pending.json
  - All snapshot objects referenced by manifest.json
  - All snapshot objects referenced by previous_snapshot.json (rollback safety)
  - All snapshot objects referenced by rollback_pending.json (in-flight rollback)
  - Any object younger than --keep-min-age-hours (default grace window: 24h)

NOTE: Standalone rollback (`publish_r2.py --rollback`) must be serialized with
`gc_r2.py --apply` so GC never races with an active rollback swap.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from typing import Any

DEFAULT_BUCKET = "treedb-site-snapshots-prod"
DEFAULT_PREFIX = "search/v1"
DEFAULT_KEEP_MIN_AGE_HOURS = 24.0


def normalize_prefix(prefix: str) -> str:
    return prefix.strip("/")


def make_r2_client() -> Any:
    access_key = os.environ.get("R2_ACCESS_KEY_ID")
    secret_key = os.environ.get("R2_SECRET_ACCESS_KEY")
    account_id = os.environ.get("R2_ACCOUNT_ID") or os.environ.get("CLOUDFLARE_ACCOUNT_ID")
    endpoint_url = os.environ.get("R2_ENDPOINT_URL")
    if not endpoint_url and account_id:
        endpoint_url = f"https://{account_id}.r2.cloudflarestorage.com"

    missing = []
    if not access_key:
        missing.append("R2_ACCESS_KEY_ID")
    if not secret_key:
        missing.append("R2_SECRET_ACCESS_KEY")
    if not endpoint_url:
        missing.append("R2_ENDPOINT_URL (or R2_ACCOUNT_ID / CLOUDFLARE_ACCOUNT_ID)")
    if missing:
        raise RuntimeError("Missing required R2 environment variables: " + ", ".join(missing))

    try:
        import boto3
        from botocore.config import Config
    except ImportError as exc:
        raise RuntimeError("boto3 is required for R2 GC operations") from exc

    return boto3.client(
        "s3",
        endpoint_url=endpoint_url,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
        config=Config(signature_version="s3v4"),
    )


def read_json_object(client: Any, bucket: str, key: str) -> dict[str, Any] | None:
    try:
        resp = client.get_object(Bucket=bucket, Key=key)
    except Exception as exc:  # noqa: BLE001
        code = getattr(exc, "response", {}).get("Error", {}).get("Code")
        if code in ("NoSuchKey", "404"):
            return None
        raise
    return json.loads(resp["Body"].read().decode("utf-8"))


def protected_keys_from_manifest(manifest: dict[str, Any] | None) -> tuple[set[str], set[str]]:
    keys: set[str] = set()
    snapshot_ids: set[str] = set()
    if not isinstance(manifest, dict):
        return keys, snapshot_ids
    sid = manifest.get("snapshot_id")
    if isinstance(sid, str) and sid:
        snapshot_ids.add(sid)
    files = manifest.get("files")
    if isinstance(files, list):
        for entry in files:
            if isinstance(entry, dict) and isinstance(entry.get("key"), str):
                keys.add(entry["key"])
    return keys, snapshot_ids


def compute_protected_set(
    prefix: str,
    current_manifest: dict[str, Any] | None,
    previous_pointer: dict[str, Any] | None,
    pending_rollback: dict[str, Any] | None = None,
) -> tuple[set[str], set[str]]:
    protected_keys = {
        f"{prefix}/manifest.json",
        f"{prefix}/previous_snapshot.json",
        f"{prefix}/rollback_pending.json",
    }
    protected_snapshots: set[str] = set()

    cur_keys, cur_sids = protected_keys_from_manifest(current_manifest)
    protected_keys.update(cur_keys)
    protected_snapshots.update(cur_sids)

    if isinstance(previous_pointer, dict):
        rollback_sid = previous_pointer.get("rollback_snapshot_id")
        if isinstance(rollback_sid, str) and rollback_sid:
            protected_snapshots.add(rollback_sid)
        prev_keys, prev_sids = protected_keys_from_manifest(previous_pointer.get("previous_manifest"))
        protected_keys.update(prev_keys)
        protected_snapshots.update(prev_sids)

    if isinstance(pending_rollback, dict):
        for field in ("original_manifest", "target_manifest"):
            pend_keys, pend_sids = protected_keys_from_manifest(pending_rollback.get(field))
            protected_keys.update(pend_keys)
            protected_snapshots.update(pend_sids)

    return protected_keys, protected_snapshots


def is_protected(key: str, prefix: str, protected_keys: set[str], protected_snapshots: set[str]) -> bool:
    if key in protected_keys:
        return True
    snap_prefix = f"{prefix}/snapshots/"
    if key.startswith(snap_prefix):
        rest = key[len(snap_prefix) :]
        sid = rest.split("/", 1)[0]
        if sid in protected_snapshots:
            return True
    return False


def list_objects(client: Any, bucket: str, prefix: str) -> list[dict[str, Any]]:
    objects: list[dict[str, Any]] = []
    continuation_token: str | None = None
    while True:
        kwargs: dict[str, Any] = {"Bucket": bucket, "Prefix": prefix}
        if continuation_token:
            kwargs["ContinuationToken"] = continuation_token
        resp = client.list_objects_v2(**kwargs)
        objects.extend(resp.get("Contents", []))
        if not resp.get("IsTruncated"):
            break
        continuation_token = resp.get("NextContinuationToken")
    return objects


def run_gc(args: argparse.Namespace) -> int:
    prefix = normalize_prefix(args.prefix)
    manifest_key = f"{prefix}/manifest.json"
    prev_key = f"{prefix}/previous_snapshot.json"
    pending_key = f"{prefix}/rollback_pending.json"
    client = make_r2_client()

    current_manifest = read_json_object(client, args.bucket, manifest_key)
    previous_pointer = read_json_object(client, args.bucket, prev_key)
    pending_rollback = read_json_object(client, args.bucket, pending_key)
    protected_keys, protected_snapshots = compute_protected_set(
        prefix,
        current_manifest,
        previous_pointer,
        pending_rollback,
    )

    cutoff = datetime.now(timezone.utc) - timedelta(hours=args.keep_min_age_hours)
    objects = list_objects(client, args.bucket, f"{prefix}/snapshots/")

    kept: list[str] = []
    candidates: list[str] = []
    for obj in objects:
        key = obj["Key"]
        last_modified = obj.get("LastModified")
        if is_protected(key, prefix, protected_keys, protected_snapshots):
            kept.append(key)
            continue
        if isinstance(last_modified, datetime):
            lm = last_modified if last_modified.tzinfo else last_modified.replace(tzinfo=timezone.utc)
            if lm > cutoff:
                kept.append(key)
                continue
        candidates.append(key)

    summary = {
        "bucket": args.bucket,
        "prefix": prefix,
        "apply": bool(args.apply),
        "protected_snapshots": sorted(protected_snapshots),
        "kept_count": len(kept),
        "candidate_count": len(candidates),
        "sample_candidates": candidates[:10],
    }

    if args.apply and candidates:
        errors: list[dict[str, Any]] = []
        for i in range(0, len(candidates), 1000):
            batch = [{"Key": k} for k in candidates[i : i + 1000]]
            resp = client.delete_objects(Bucket=args.bucket, Delete={"Objects": batch, "Quiet": True})
            batch_errors = resp.get("Errors", []) if isinstance(resp, dict) else []
            if batch_errors:
                errors.extend(batch_errors)
        if errors:
            summary["errors"] = errors
            summary["deleted_count"] = len(candidates) - len(errors)
            print(json.dumps(summary, indent=2))
            raise RuntimeError(f"Bulk delete failed for {len(errors)} object(s)")
        summary["deleted_count"] = len(candidates)

    print(json.dumps(summary, indent=2))
    return 0


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bucket", default=DEFAULT_BUCKET, help=f"R2 bucket name (default: {DEFAULT_BUCKET})")
    parser.add_argument("--prefix", default=DEFAULT_PREFIX, help=f"R2 key prefix (default: {DEFAULT_PREFIX})")
    parser.add_argument(
        "--keep-min-age-hours",
        type=float,
        default=DEFAULT_KEEP_MIN_AGE_HOURS,
        help=f"Minimum age in hours before an unreferenced object is eligible for deletion (default: {DEFAULT_KEEP_MIN_AGE_HOURS})",
    )
    parser.add_argument("--apply", action="store_true", help="Actually delete eligible objects (default: dry-run)")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    return run_gc(parse_args(sys.argv[1:] if argv is None else argv))


if __name__ == "__main__":
    raise SystemExit(main())
