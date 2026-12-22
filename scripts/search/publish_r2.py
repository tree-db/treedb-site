#!/usr/bin/env python3
"""Publish staged search snapshots to Cloudflare R2 with atomic rollback pointer."""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_BUCKET = "treedb-site-snapshots-prod"
DEFAULT_PREFIX = "search/v1"
IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable"
MUTABLE_CACHE_CONTROL = "public, max-age=60, stale-while-revalidate=300"


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def normalize_prefix(prefix: str) -> str:
    return prefix.strip("/")


def infer_content_type(path: Path) -> str:
    if path.suffix == ".json":
        return "application/json; charset=utf-8"
    if path.suffix == ".wasm":
        return "application/wasm"
    guessed, _ = mimetypes.guess_type(str(path))
    return guessed or "application/octet-stream"


def sha256_file(path: Path) -> tuple[str, int]:
    digest = hashlib.sha256()
    size = 0
    with path.open("rb") as fh:
        while chunk := fh.read(1024 * 1024):
            digest.update(chunk)
            size += len(chunk)
    return digest.hexdigest(), size


def collect_snapshot_files(source_dir: Path) -> list[dict[str, Any]]:
    if not source_dir.is_dir():
        raise FileNotFoundError(f"Source directory does not exist: {source_dir}")
    entries: list[dict[str, Any]] = []
    for path in sorted(p for p in source_dir.rglob("*") if p.is_file()):
        rel = path.relative_to(source_dir).as_posix()
        sha, size = sha256_file(path)
        entries.append(
            {
                "path": rel,
                "local_path": path,
                "size": size,
                "sha256": sha,
                "content_type": infer_content_type(path),
            }
        )
    if not entries:
        raise ValueError(f"Source directory contains no files: {source_dir}")
    return entries


def derive_snapshot_id(entries: list[dict[str, Any]], explicit: str | None) -> str:
    if explicit:
        cleaned = explicit.strip()
        if not cleaned or "/" in cleaned or ".." in cleaned:
            raise ValueError(f"Invalid snapshot id: {explicit!r}")
        return cleaned
    digest = hashlib.sha256()
    for entry in entries:
        digest.update(f"{entry['path']}:{entry['size']}:{entry['sha256']}\n".encode("utf-8"))
    return digest.hexdigest()[:16]


def build_manifest(
    snapshot_id: str,
    prefix: str,
    entries: list[dict[str, Any]],
) -> dict[str, Any]:
    files = []
    total_bytes = 0
    for entry in entries:
        key = f"{prefix}/snapshots/{snapshot_id}/{entry['path']}"
        total_bytes += entry["size"]
        files.append(
            {
                "path": entry["path"],
                "key": key,
                "size": entry["size"],
                "sha256": entry["sha256"],
                "content_type": entry["content_type"],
            }
        )
    return {
        "schema_version": 1,
        "snapshot_id": snapshot_id,
        "prefix": prefix,
        "published_at": utc_now_iso(),
        "total_bytes": total_bytes,
        "files": files,
    }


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
        raise RuntimeError("boto3 is required for non-dry-run R2 operations") from exc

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


def put_json_object(client: Any, bucket: str, key: str, payload: dict[str, Any]) -> None:
    body = (json.dumps(payload, indent=2, sort_keys=True) + "\n").encode("utf-8")
    client.put_object(
        Bucket=bucket,
        Key=key,
        Body=body,
        ContentType="application/json; charset=utf-8",
        CacheControl=MUTABLE_CACHE_CONTROL,
    )


def rollback(args: argparse.Namespace) -> int:
    prefix = normalize_prefix(args.prefix)
    manifest_key = f"{prefix}/manifest.json"
    prev_key = f"{prefix}/previous_snapshot.json"
    if args.dry_run:
        print(f"[dry-run] Would rollback s3://{args.bucket}/{manifest_key} from s3://{args.bucket}/{prev_key}")
        return 0

    client = make_r2_client()
    prev = read_json_object(client, args.bucket, prev_key)
    if not prev or "previous_manifest" not in prev:
        raise RuntimeError(f"No rollback pointer found at s3://{args.bucket}/{prev_key}")

    current = read_json_object(client, args.bucket, manifest_key)
    restored = prev["previous_manifest"]
    put_json_object(client, args.bucket, manifest_key, restored)
    if current and current.get("snapshot_id") != restored.get("snapshot_id"):
        put_json_object(
            client,
            args.bucket,
            prev_key,
            {
                "schema_version": 1,
                "rollback_snapshot_id": current.get("snapshot_id"),
                "recorded_at": utc_now_iso(),
                "previous_manifest": current,
            },
        )
    print(f"Rolled back {manifest_key} to snapshot_id={restored.get('snapshot_id')}")
    return 0


def publish(args: argparse.Namespace) -> int:
    prefix = normalize_prefix(args.prefix)
    source_dir = Path(args.source_dir).resolve()
    entries = collect_snapshot_files(source_dir)
    snapshot_id = derive_snapshot_id(entries, args.snapshot_id)
    manifest = build_manifest(snapshot_id, prefix, entries)

    manifest_key = f"{prefix}/manifest.json"
    prev_key = f"{prefix}/previous_snapshot.json"

    if args.dry_run:
        summary = {
            "bucket": args.bucket,
            "prefix": prefix,
            "snapshot_id": snapshot_id,
            "file_count": len(entries),
            "total_bytes": manifest["total_bytes"],
            "manifest_key": manifest_key,
            "previous_snapshot_key": prev_key,
            "sample_keys": [f["key"] for f in manifest["files"][:5]],
        }
        print(json.dumps(summary, indent=2))
        return 0

    client = make_r2_client()

    # 1. Upload immutable snapshot files first so manifest never points at missing objects.
    for entry in entries:
        key = f"{prefix}/snapshots/{snapshot_id}/{entry['path']}"
        with entry["local_path"].open("rb") as fh:
            client.put_object(
                Bucket=args.bucket,
                Key=key,
                Body=fh,
                ContentType=entry["content_type"],
                CacheControl=IMMUTABLE_CACHE_CONTROL,
            )

    # 2. Record previous_snapshot.json rollback pointer before updating manifest.json.
    current = read_json_object(client, args.bucket, manifest_key)
    if current and current.get("snapshot_id") != snapshot_id:
        put_json_object(
            client,
            args.bucket,
            prev_key,
            {
                "schema_version": 1,
                "rollback_snapshot_id": current.get("snapshot_id"),
                "recorded_at": utc_now_iso(),
                "previous_manifest": current,
            },
        )

    # 3. Atomically swap manifest.json last.
    put_json_object(client, args.bucket, manifest_key, manifest)
    print(f"Published snapshot_id={snapshot_id} ({len(entries)} files, {manifest['total_bytes']} bytes) to s3://{args.bucket}/{manifest_key}")
    return 0


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bucket", default=DEFAULT_BUCKET, help=f"R2 bucket name (default: {DEFAULT_BUCKET})")
    parser.add_argument("--prefix", default=DEFAULT_PREFIX, help=f"R2 key prefix (default: {DEFAULT_PREFIX})")
    parser.add_argument("--source-dir", default="dist/treedb-dev-search", help="Directory containing staged snapshot files")
    parser.add_argument("--snapshot-id", default=None, help="Explicit immutable snapshot id (default: content hash prefix)")
    parser.add_argument("--rollback", action="store_true", help="Swap manifest.json back to previous_snapshot.json")
    parser.add_argument("--dry-run", action="store_true", help="Print planned operations without contacting R2")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    return rollback(args) if args.rollback else publish(args)


if __name__ == "__main__":
    raise SystemExit(main())
