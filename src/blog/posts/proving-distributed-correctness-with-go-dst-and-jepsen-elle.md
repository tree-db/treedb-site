---
title: "Proving Distributed Correctness in Pure Go: Seeded Simulation, Porcupine, Jepsen Elle, and HTTP 412 Fencing"
slug: proving-distributed-correctness-with-go-dst-and-jepsen-elle
date: "2026-12-26T10:00:00Z"
author: "TreeDB Engineering"
summary: "How treedb-distributed tests Raft leader crashes, HTTP 412 S3 fencing, 100,000-transaction qty=1 flash sales, live splits with +40 ms HLC skew, 2+2+1 full-region kills, and 10,000-permutation CRDT semilattice laws with seeded simulation in pure Go before code reaches main."
tags: [distributed, verification, testing, dst, consistency]
canonical: "https://treedb.dev/blog/proving-distributed-correctness-with-go-dst-and-jepsen-elle"
---

Distributed storage bugs hide in narrow timing windows that ordinary unit tests never hit: a follower applying a split barrier at the exact millisecond a coordinator crashes mid-`STAGING` (the 1-RTT parallel-commit intent-staging phase), a zombie primary waking up after a disaster-recovery cutover to overwrite an object-store manifest, or an asymmetric network partition reordering CRDT deltas across three regions. Running multi-hour chaos clusters catches some of these failures eventually, but reproducing a rare race from a noisy production log can burn days.

`github.com/tree-db/treedb-distributed` pushes those failure modes straight into fast, repeatable CI verification. Every PR runs under `go test -trimpath -race -count=1 ./...` alongside four complementary verification layers: seeded simulation (`go-dst-kit` + `dstlint`), linearizability and transactional isolation checkers (Porcupine and Jepsen Elle), exact-boundary WAL crash recovery tests, and static dependency and import-boundary guards.

## Seeded simulation with `go-dst-kit` and `dstlint`

Concurrency primitives, wall clocks, and Go map iteration order are the three main sources of non-determinism in Go distributed systems. Across `loglet/safekeeper`, `virtuallog`, `txn`, `dr`, and `sim/`, `treedb-distributed` routes locks, channels, timers, and virtual clocks through `github.com/prince776/go-dst-kit/dst` (`dst.World`, `dst.Mutex`, `dst.MakeChan`, `hlc.NewDSTClockSource`) and enforces repeatable map iteration with `dstlint -only map-order`.

When a test fails on seed `42` under a specific sequence of dropped packets, reordered `MsgApp` frames, or delayed `503` responses, re-running with the exact same seed replays the identical schedule in milliseconds. The `sim/` package exercises:

- **Safekeeper consensus faults:** Leader crashes, minority partitions, dropped and reordered transport messages, non-contiguous Raft index skipping (leader no-op and `ConfChangeV2` entries), and failover retry liveness.
- **S3 CAS fencing and Hot-to-Cold handoff:** Competing writers racing on `PutIfMatch` (`If-Match: <etag>`) and `PutIfAbsent` (`If-None-Match: *`) where stale owners must fail closed with `virtuallog.ErrFenced` / `objstore.ErrPreconditionFailed` (HTTP `412`), `503` transient retries, and remote snapshot GC safety ensuring `<prefix>/wal/...` segments are never swept.
- **Exact-boundary WAL crash recovery (`wal_prealloc_test.go`):** Written-extent chunk growth, seccomp `EPERM` and runtime `pwritev2(RWF_DSYNC)` fallbacks, unsynced-prefix poisoning on writeback errors, deferred boundary commit-only frames, and `0`/`1`/`2`/`3`-byte torn CRC trailer recovery on oversized appends while rejecting complete corrupt frames fail-closed.

## Checking linearizability and serializability with Porcupine and Jepsen Elle

Seeded simulation generates adversarial schedules; history checkers prove that client-observed reads and writes never violate the promised consistency model.

- **Porcupine linearizability:** Used on leader handoff (`TransferLeader`, `3,503/3,503` keys verified), cascading online `O(1)` range splits and merges (`177,574` operations across `1 -> 32 -> 28` ranges), `SafeTime` bounded-staleness follower reads (`0` staleness violations), and `3 -> 5` live auto-balancer scale-out with Hot-to-Cold tiering (`13,525` operations).
- **Jepsen Elle (`rw-register` + `list-append`) with live nemesis faults:** Used on multi-shard 1-RTT Parallel Commit transactions and `2+2+1` full-region kill failovers. Under the contended `qty=1` flash-sale harness (`4` shards, `c=64`, `fsync=false`), `100,000` attempted transactions (`26,971` sold, `26,960` restocked, `37,005` out-of-stock, `43,133` retried conflict aborts) produced `0` double-sells, `0` balance leaks, and `0` deadlocks. The companion Jepsen Elle run injected `8` nemesis start/stop events across `4` fault actions (`2` live range splits, `+40 ms` HLC clock skew, and transient shard faults/leader transfers) over `861` committed transactions (`3,910`-line history) with `0` anomalies. The `fsync=true` NVMe companion (`10,000` attempts, `357` Elle commits, `8` nemesis events, `2` splits) also reported `0` anomalies.
- **Full-region kill verification:** In the `SURVIVE REGION` `2+2+1` WAL-only witness failover test, killing 100% of `us-east` nodes and severing the region's WAN links mid-workload transitioned cleanly from Epoch 1 to Epoch 2 in `4,680.3 ms` with `0` lost committed transactions (`80` pre-kill + `168` post-kill = `248`) and `0` Jepsen Elle anomalies across a `510`-line history.

## Verifying cross-shard disaster recovery and zombie fencing

Asynchronous disaster recovery (`dr.AsyncWALShipper` + `dr.ExecuteDRRecover`) faces a subtle atomicity trap: if Range 1 ships WAL records `500 ms` ahead of Range 2 before a primary region goes dark, blindly replaying each range to its own latest segment can leave half of a cross-shard transfer committed and the other half missing.

`dr/dr_dst_test.go` (`TestDST_DR_AsymmetricRangeShippingLagPreservesACIDInvariants`) constructs that exact asymmetric lag window under seeded simulation, blackholes both the primary compute nodes and the primary S3 endpoint (`HTTP 503`), and runs `ExecuteDRRecover`. Recovery computes the global consistent frontier `T_safe = min(ShippedClosedTimestamp)`, rolls forward every committed 1-RTT transaction at or before `T_safe`, strips every uncommitted or post-`T_safe` write intent, and verifies exact balance conservation across all accounts. Then it brings the zombie primary back online and asserts that its next `FlushOnce` fails closed with both `dr.ErrFenced` and `objstore.ErrPreconditionFailed` (HTTP `412`) and halts the shipper permanently.

On bare-metal NVMe (`64` ranges, `256` accounts, 5-run median), the same full blackout cutover recovered `64/64` ranges in `3.072 s` (`64` WAL segments replayed, `16` intents rolled forward, `2` pending stripped, `0` torn transfers, `100%` balance conservation) and fenced both the zombie `AsyncWALShipper` and `ObjStoreMetadataStore` with HTTP `412`.

## Checking 10,000 CRDT semilattice permutations and 1,000-seed split-brains

For opt-in `ASYNC ACTIVE_ACTIVE` tables, correctness means algebraic convergence rather than linearizability. Every CRDT type (`WholeRowLWW`, `FieldLWWEnvelope`, `PNCounter`, `ORSet`, and `CompositeCRDT`) must obey commutativity, associativity, and idempotency so that any delivery order, duplicate batch, or anti-entropy replay produces bit-identical bytes.

- **`TestDST_CRDTSemilatticeLaws_10000Permutations` (`crdt/crdt_property_dst_test.go`):** Runs `100` seeds × `100` randomized mutation DAGs (`10,000` permutations) across `5` simulated replicas, delivering deltas in independent random orders with duplicates, exact-stamp ties, row resurrection after delete, concurrent OR-Set add-wins, and `CompactMetadata(safeGlobalHLC)` tombstone pruning, asserting byte-for-byte identical canonical encodings.
- **1,000-seed split-brain soak:** Across `1,000` independent seeds (`3` regions, `84,000` total ops, `6,000` WAL gaps, `3,590` reorders, `7,533` duplicates), `1,000/1,000` (`100%`) converged to bit-identical SHA-256 digests in `122.7–123.6 ms` with `0` diverged seeds, `0` echo loops, and exact PN-Counter conservation.

## Static architectural and dependency firewalls

Correctness also covers the dependency graph and package boundaries. `internal/repoguards/firewall_test.go` runs in every `go test` invocation to guarantee:

1. **Zero CGO (`CGO_ENABLED=0`)** across every package and binary.
2. **Permissive OSS only (MIT / Apache-2.0 / BSD):** Rejects forbidden imports including `github.com/hashicorp/*`, `go.etcd.io/bbolt`, `github.com/lni/dragonboat*`, and `treedb.dev/internal/*`.
3. **Consensus-agnostic virtual log:** Verifies `virtuallog/` never imports `go.etcd.io/raft/v3`, keeping hot and cold loglets cleanly decoupled.

Combined with core TreeDB's [61 Lean 4 formal proofs and modeled power-loss crash witnesses](/verification), these layers give `treedb-distributed` repeatable, sub-minute verification from local B+Tree page durability all the way up to multi-region failover and CRDT convergence.
