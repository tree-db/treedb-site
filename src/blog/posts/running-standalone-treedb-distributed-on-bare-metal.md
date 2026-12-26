---
title: "Running Standalone Distributed TreeDB on Bare Metal: mTLS, Query Workers, Cloning, and Live 3-Host Verification"
slug: running-standalone-treedb-distributed-on-bare-metal
date: "2026-12-26T09:00:00Z"
author: "TreeDB Engineering"
summary: "How we wired multi-protocol mTLS 1.3 Raft, stateless -role=query-only analytical and hybrid-search endpoints, pgwire CLONE DATABASE, mode-0600 dr-recover configs, and live cross-host CRDTs into the compiled treedb-node and treedb-controlplane binaries—and verified all four operational workflows across three physical Linux hosts."
tags: [distributed, operations, mtls, bare-metal, benchmarks]
canonical: "https://treedb.dev/blog/running-standalone-treedb-distributed-on-bare-metal"
---

Library-level integration tests are necessary for developing consensus protocols, but operators do not deploy unit tests. They deploy compiled binaries across physical servers, rotate TLS certificates, inspect `/admin/status` over HTTPS, run `CLONE DATABASE` from a PostgreSQL client, and execute disaster-recovery commands without leaking object-store keys into `ps aux`.

Until recently, several capabilities in `tree-db/treedb-distributed` existed only as Go library packages: `-locality` and `-clock-source` health reporting, stateless `-role=query-only` analytical and hybrid-search endpoints, SQL `CLONE DATABASE` over `pgwire`, mode-`0600` credential files for `dr-recover`, and cross-host asynchronous CRDT shipping. We wired all five directly into the standalone `treedb-node` and `treedb-controlplane` binaries (`CGO_ENABLED=0`) and verified them end-to-end across three physical Ubuntu Linux NVMe servers with real WAL `fsync` enabled and zero synthetic `tc netem` rules.

## Three physical Linux hosts, real fsync, and authentic network jitter

All standalone verification runs executed compiled `linux/amd64` `CGO_ENABLED=0` binaries from `tree-db/treedb-distributed@9914dd11` (driven by `treedb_cluster_bench -suite live3host` in `tree-db/treedb-bench`) across three bare-metal hosts (shown below with example private addresses `10.0.0.11–13`):

- **Node 1 (`10.0.0.11`):** AMD Ryzen 7 9700X (`16` logical CPUs, `29 GiB` RAM, Linux `7.0.0-31`) — primary Raft node (`us-east-1a`), `-role=query-only` worker, `pgwire` clone and `dr-recover`, and `us-east` CRDT peer.
- **Node 2 (`10.0.0.12`):** Intel Core i5-11400F (`12` logical CPUs, `31 GiB` RAM, Linux `6.8.0-138`) — follower Raft node (`us-east-1b`, isolated ephemeral ports).
- **Node 3 (`10.0.0.13`):** Intel Core Ultra 5 225F (`10` logical CPUs, `30 GiB` RAM, Linux `7.0.0-48`) — follower Raft node (`eu-west-1a`), cross-host S3-compatible HTTP store (`:26099`), and `eu-west` CRDT peer.

Baseline ICMP round-trip times (10 packets, `100 ms` interval) reflected real physical links: `0.659 ms` average (`0.450–0.965 ms`) between Nodes 2 and 3, `2.489 ms` average (`0.796–5.424 ms`) between Nodes 1 and 2, and `59.391 ms` average (`3.875–115.999 ms`, `52.419 ms` mdev) across the physical wireless hop between Nodes 1 and 3. Because `TREEDB_R2_TEST_URI` was unset and production Cloudflare R2 buckets are never used for automated test writes, the object-store workflows exercised a live cross-host S3-compatible HTTP server (`S3SimHandler` running on Node 3) accessed over the real network from Node 1.

## Live 3-host mTLS 1.3 Raft across four client protocols

Starting a 3-host self-hosted Raft cluster with mutual TLS 1.3 (`-tls-require-client-cert`), real WAL `fsync` (`-disable-wal-sync=false`), explicit locality tags (`-locality`), and NTP clock bounds (`-clock-source=ntp -clock-max-offset=250ms`) requires zero external object storage:

```sh
./bin/treedb-node -mode=selfhosted -role=primary -node-id=1 -owner-id=node-1 \
  -partition=live-p0 -epoch=1 -data-dir=/var/lib/treedb/n1 \
  -http-addr=0.0.0.0:26181 -raft-addr=0.0.0.0:26141 \
  -pg-addr=0.0.0.0:26151 -mongo-addr=0.0.0.0:26161 -native-addr=0.0.0.0:26171 \
  -peers=1=10.0.0.11:26141,2=10.0.0.12:26142,3=10.0.0.13:26143 \
  -locality=region=us-east,zone=us-east-1a \
  -clock-source=ntp -clock-max-offset=250ms \
  -tls-ca=./pki/ca.pem -tls-cert=./pki/node-1.crt -tls-key=./pki/node-1.key \
  -tls-require-client-cert
```

Every node reported healthy locality and `clock_fenced=false` over mTLS 1.3 `/healthz` and `/admin/status`. Executing `100` serial 1-client durable quorum writes (`fsync` ON, mTLS 1.3) on each of the four exposed protocols produced `0` errors:

- **`http_kv` (`PUT /kv/...`):** `100` ops, `0` errors, `161.1 ops/s` (`5.22 ms` p50, `10.65 ms` p95, `17.05 ms` p99).
- **`nativewire` (`InsertBatch`, `AckRaftCommitted`):** `100` ops, `0` errors, `159.1 ops/s` (`5.14 ms` p50, `12.53 ms` p95, `18.53 ms` p99).
- **`pgwire` (`INSERT` + `SELECT` verify):** `100` ops, `0` errors, `140.1 ops/s` (`6.05 ms` p50, `15.39 ms` p95, `23.43 ms` p99).
- **`mongo_gateway` (`insert` + `find` verify):** `100` ops, `0` errors, `154.3 ops/s` (`5.58 ms` p50, `12.41 ms` p95, `15.69 ms` p99).

Rotating Raft leadership across all three physical hosts via `POST /v1/admin/transfer-leader` (also aliased at `POST /admin/transfer-leader`; `1 -> 3 -> 2 -> 1`, verifying `LeaderID == TargetNodeID` on every hop with idle foreground traffic) took `[12.625, 9.856, 8.199] ms` (median `9.856 ms`). A graceful `POST /v1/admin/drain` (aliased at `POST /admin/drain`) primary handoff completed in `144.144 ms`, and a post-failover durable KV write against the new primary succeeded cleanly.

## Stateless `-role=query-only` workers over cross-host object storage

Operators often want analytical `GROUP BY` scans and BM25 + vector hybrid searches to read published snapshots without touching OLTP Raft primaries. Standalone `treedb-node -mode=cloud-cold -role=query-only` exposes `POST /v1/query/plan` and `POST /v1/query/hybrid` directly, backed by a lazily mounted `QueryOnlyHostManager` and bounded `NodeColdCache`. Use `-objstore="s3://..."` or `"r2://..."` (with a mode-`0600` `-config` file) for cloud buckets, or `-s3-endpoint` and `-s3-prefix` for custom S3-compatible HTTP endpoints:

```sh
./bin/treedb-node -mode=cloud-cold -role=query-only -node-id=11 -owner-id=qo-1 \
  -partition=qo-1 -data-dir=/var/lib/treedb/qo-1 -http-addr=127.0.0.1:26281 \
  -query-database=livebench \
  -s3-endpoint=http://10.0.0.13:26099 -s3-prefix=live3host
```

Mounted on Node 1 against 48 MVCC analytical and vector documents published to the cross-host object store on Node 3:

- **`POST /v1/query/plan` (`GROUP BY category`, `SUM`, `COUNT`):** Initial snapshot mount completed in `494.60 ms`; subsequent warm queries (`n=10`) ran at `0.25 ms` p50 and `0.73 ms` p99/max, returning all three ordered groups (`compute`, `network`, `storage`).
- **`POST /v1/query/hybrid` (BM25 + cosine vector top-3):** First post-mount call ran in `0.85 ms`; warm queries (`n=10`) ran at `0.31 ms` p50 and `0.92 ms` p99/max with exact `top1 = row/000` validation.
- **Measured OLTP isolation:** `oltp_primary_rpcs = 0`, `wal_bytes_written = 0`, `raft_votes = 0`, and `POST /v1/kv/write` failed closed with HTTP `409 Conflict`.

## SQL `CLONE DATABASE` over `pgwire` and mode-`0600` `dr-recover`

Two operational workflows previously required custom Go glue: cloning a database from SQL and running disaster recovery without putting S3 secrets on the command line.

When `treedb-node` starts with `-pg-addr` and an object-store backend, `pgwire` handles `CLONE DATABASE <src> TO <dst> [AS OF SYSTEM TIME '<rfc3339>']` directly over the PostgreSQL wire protocol (point-in-time WAL replay via `RestoreAsOf` / `RestoreDatabaseAsOf` remains a Go API on `controlplane.PITRBranchManager`). Against the live cross-host object store on Node 3, `CLONE DATABASE prod TO staging_... AS OF SYSTEM TIME ...;` finished in `36.96 ms` while empirically writing `0` new data blobs under `objects/` (verified via before/after object listing), and a duplicate target name failed closed with PostgreSQL `SQLSTATE 42P04`.

For cross-region disaster recovery, `treedb-controlplane dr-recover -config /etc/treedb/dr.json` enforces mode `0600` permissions on Unix whenever the config file contains S3 or R2 secrets (`"s3"` / `"dr_s3"` `access_key_id` and `secret_access_key`), keeping credentials out of shell history and host process listings. Non-dry-run cutovers require `-restore-dir` (or `"restore_dir"` in JSON) so recovered ranges materialize to a verified local path:

```sh
install -m 0600 /dev/null /etc/treedb/dr.json
cat <<'EOF' > /etc/treedb/dr.json
{
  "objstore_dr_mirror": "http://10.0.0.13:26099",
  "prefix": "live3host-dr",
  "region": "us-east",
  "s3": {
    "region": "us-east-1",
    "access_key_id": "<PRIMARY_ACCESS_KEY_ID>",
    "secret_access_key": "<PRIMARY_SECRET_ACCESS_KEY>"
  },
  "dr_s3": {
    "region": "eu-central-1",
    "access_key_id": "<DR_ACCESS_KEY_ID>",
    "secret_access_key": "<DR_SECRET_ACCESS_KEY>"
  }
}
EOF

./bin/treedb-controlplane dr-recover -config /etc/treedb/dr.json -dry-run
./bin/treedb-controlplane dr-recover -config /etc/treedb/dr.json \
  -restore-dir /var/lib/treedb/dr-recovered -dry-run=false
```

In live verification across Nodes 1 and 3 (using the secret-free local HTTP mirror on Node 3), the dry-run validated the DR frontier with zero secrets in `argv`, and the full cutover restored the range cleanly into `-restore-dir` in `192.66 ms`.

## Live cross-host async active-active CRDTs over mTLS 1.3

Finally, standalone `treedb-node` can run opt-in asynchronous active-active CRDT replication across independent clusters using `-async-crdt-region`, `-async-crdt-table`, `-async-crdt-policy`, `-async-crdt-peers`, and `-async-crdt-repair-interval`. Peer-to-peer `/v1/async-crdt/replicate` and `/v1/async-crdt/merkle` routes enforce mTLS 1.3 `RoleNode` X.509 SAN authorization.

We started two standalone `treedb-node` processes—`us-east` on Node 1 and `eu-west` on Node 3—configured with `LWW_FIELD`, real WAL `fsync`, and mTLS 1.3, then sent 50 disjoint-field writes to shared keys `profile/000`..`profile/049` on each host:

- **Local commits on Node 1 (`us-east`, driver co-located):** `2.30 ms` p50, `5.11 ms` p95, `5.76 ms` p99 (`0` WAN hops, durable local WAL).
- **Remote-driver writes to Node 3 (`eu-west`, crossing the physical wireless link from Node 1):** `6.61 ms` p50, `25.93 ms` p95, `189.70 ms` p99.
- **Cross-host convergence:** Both nodes acknowledged all peer sequences and matched identical 256-bucket SipHash-2-4-128 Range Merkle root digests in `23.62 ms`, with `0` echo loops and `0` Merkle repair errors.

## Scope and next steps

Every command and latency figure above is reproducible from the `live-3host-s3-r2-scorecard.md` runbook in `tree-db/treedb-bench`. Keep two operational boundaries in mind: live Cloudflare R2 verification requires supplying a dedicated test bucket via `TREEDB_R2_TEST_URI`, and multi-range auto-balanced sharding or multi-shard `TxnCoordinator` clusters are still assembled through the Go packages (`node.RangeManager`, `controlplane`, `txn`) rather than a single standalone daemon flag.

For the underlying storage and consensus design, read [One COW B+Tree, Two Consensus Tiers, Optional S3](/blog/single-cut-distributed-treedb-architecture) or explore the [Distributed TreeDB overview](/distributed).
