---
title: "Cutting Embedded Arrow Export 4.98× and Compaction Peak Memory by 48.6%"
slug: cutting-python-arrow-export-5x-and-compaction-rss-in-half
date: "2026-12-26T14:00:00Z"
author: "TreeDB Engineering"
summary: "How parallel LIMIT Arrow streaming, concurrent C-ABI batch export, and bounded wide-schema compaction memory closed the two biggest gaps in embedded TreeDB's v0.1.25 ClickBench scorecard—alongside the semantic compression-policy registry built separately in core TreeDB."
tags: [performance, arrow, compaction, compression, go, python]
canonical: "https://treedb.dev/blog/cutting-python-arrow-export-5x-and-compaction-rss-in-half"
---

When our [released `v0.1.25` embedded Python ClickBench scorecard](/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench) landed, TreeDB already led all 43 warm SQL queries (`0.563 s` vs. persistent DuckDB's `1.649 s`), durable disk size excluding the `4.0 MiB` write-ahead log (`918.4 MiB` `WAL-excl` vs. `1.7 GiB`), and mixed OLTP. Two weak spots stood out right beside those numbers:

1. **1M-row fresh-process Arrow export (8 columns, ~152 MiB) from the 10M-row table took `0.223 s`**, trailing persistent DuckDB (`0.073 s`) and Polars (`0.026 s`).
2. **10M-row ClickBench compaction peaked at `8.45 GiB` RSS**, even though loading the Parquet slice only peaked at `3.4 GiB`.

Two targeted PRs on unreleased `main` ([`tree-db/treedb#1531`](https://github.com/tree-db/treedb/pull/1531) at `3fb6fc69` and [`tree-db/treedb-integrations#37`](https://github.com/tree-db/treedb-integrations/pull/37) at `bc2504bf`) closed both gaps without sacrificing query speed or on-disk compactness. In parallel, separate architectural groundwork in `internal/compresspolicy` replaced scattered hardcoded codec cutoffs with semantic balance profiles so future codecs plug in without rewriting selection logic.

## Verified before-and-after results on the same host

All measurements below ran in the same Python ClickBench harness (`treedb-bench@e8e5d92d` for the released `v0.1.25` baseline with outputs archived at `5cfee9f2`, and `treedb-bench@15da8b3f` for the unreleased `main` rerun) on the same 10-core Intel Core Ultra 5 225F (`30.4 GiB` RAM, NVMe SSD, Linux `x86_64`, Python `3.14.4`) with a warm Linux page cache (dropping OS caches requires root). Arrow export measures a single fresh-process call (cold engine cache on a warm OS page cache). The `main` rerun executed TreeDB alone, so DuckDB result parity was not re-checked in that pass (it was verified across all four engines in the `v0.1.25` baseline). `Q22` is ClickBench's substring-filter query ranking search phrases for titles matching `%Google%` outside `.google.` URLs.

| ClickBench Metric | TreeDB `v0.1.25` (`f6cac9a6` / `d5de4f7f`) | TreeDB `main` (`3fb6fc69` / `bc2504bf`) | Change |
| --- | ---: | ---: | ---: |
| 1M-row Arrow export (10M table, fresh process, 8 cols) | 0.223 s | **0.045 s** | **4.98× faster** (vs. DuckDB 0.073 s) |
| 10M-row compaction peak memory (full compaction + GC) | 8.45 GiB (10.48 s compact) | **4.34 GiB** (11.72 s compact) | **-48.6% peak RSS** (`-4.11 GiB`) |
| 43 warm queries (10M table, TreeDB-only rerun) | 0.563 s (`Q22` 0.026 s) | 0.547 s (`Q22` 0.0265 s) | 43/43 OK (`-2.8%`) |
| Compacted disk (10M table, `WAL-excl`) | 918.4 MiB | 917.8 MiB | `-0.66 MiB` |
| 1M-row Arrow export (1M table, fresh process, 8 cols) | 0.084 s | **0.045 s** | **1.84× faster** |

## Fix 1: Parallel `LIMIT` scanning and concurrent Arrow batch export

Three bottlenecks serialized the old `execute_arrow()` path when exporting `1,000,000` rows from a 10M-row compacted table:

- **Serial `LIMIT` scanning:** Queries with a `LIMIT` dropped out of multi-worker part scanning to avoid overshooting the requested row count. In `query/column_stream.go`, TreeDB now keeps parallel workers active whenever `LIMIT >= MaxColumnStreamBatchRows` (`65,536` rows per batch), coordinating remaining row counts with an atomic counter and returning `errColumnStreamLimitReached` as soon as the limit is satisfied.
- **Per-batch emit lock across the C boundary:** `sql.QueryColumnBatchesWithOptions` adds `ColumnStreamOptions{ConcurrentEmit: true}` so scan workers invoke the C-ABI callback concurrently instead of waiting behind a single emitter mutex. In `cabi/sql.go`, `startArrowStreamProducer` enables concurrent emit, copies each emitted column batch into C-owned Arrow buffers (`copyColumnBatchToOwned`) lock-free inside the worker, and widens `batchCh` from `2` to `16` so Python's Arrow consumer stays fed without stalling Go scan workers.
- **Per-string dictionary encoding overhead:** When streaming non-null dictionary-encoded string columns (`DictCodesU32`), `encodeStringChunk` now takes a two-pass pre-sized UTF-8 buffer fast path instead of growing buffers incrementally per row.

Together, those changes cut 1M-row fresh-process Arrow export from the 10M-row table **`4.98×`** (`0.223 s` → **`0.045 s`**, beating persistent DuckDB's `0.073 s`) and cut 1M-table export **`1.84×`** (`0.084 s` → **`0.045 s`**). On ClickBench fresh-process extraction, Polars (`0.026 s` at 10M, `0.018 s` at 1M), persistent DuckDB at 1M (`0.019 s`), and DuckDB Parquet View at 1M (`0.042 s`) still lead, pointing to remaining open-time and cold-column decode overhead on small tiers, while TreeDB `main` now leads persistent DuckDB at 10M.

## Fix 2: Capping wide-schema compaction memory without extra spills

ClickBench tables carry `105` columns. During the final bucket-emit stage of global sort-merge compaction, high-core hosts previously launched many bucket workers in parallel, holding 10+ full decoded buckets and wide per-column scratch slabs in RAM at the same time.

In `collections/column_store_compaction_global_sort.go` and `internal/typedcolumn/part_image.go`, four changes brought peak memory down by nearly half while keeping CPU cores busy:

1. **Bounded automatic bucket-emit budget (`2.5 GiB`):** When callers omit `GlobalSortMergeMemoryBudgetBytes`, TreeDB now caps the automatic live-heap target for the final bucket-emit stage at `2.5 GiB` (`maxGlobalSortPhase3AutoTotalBudgetBytes`), limiting wide schemas to at most `4` concurrent bucket workers so each stays at the full `512 MiB` per-worker budget cap (with `0.5 GiB` headroom) without triggering extra external spills.
2. **Parallel dictionary encoding inside each part:** Fewer outer bucket workers would leave cores idle unless each bucket encodes faster. `encodePreparedDictionaryIndexed` now dispatches dictionary encoding across up to `4` workers per part (`EncodeWorkers`), keeping cores utilized while emitting byte-for-byte identical output.
3. **Oversized spill buffer release:** Spill readers retain at most `4 MiB` of raw buffer (`globalSortSpillStreamMaxRetainRawBufBytes`) so occasional wide uncompressed spill chunks do not stay pinned on the heap across subsequent buckets.
4. **Combined scratch slab trimming:** Retained string-dictionary scratch slabs are trimmed down to `512 KiB` per column (`compactBucketBatchScratch.trimOversized`) after a bucket finishes emitting.

On the 10M-row ClickBench table, compaction peak RSS dropped **`48.6%`** (`8.45 GiB` → **`4.34 GiB`**, **`-4.11 GiB`**) while keeping virtually identical disk size (`918.4 MiB` → `917.8 MiB`, `-0.66 MiB`) and 43-query latency (`0.563 s` → `0.547 s`), trading `1.24 s` of compaction wall time (`10.48 s` → `11.72 s`).

## Replacing hardcoded codec cutoffs with semantic compression policies

Separately from PR `#1531` (and not the source of the `-0.66 MiB` or `-2.8%` deltas above), TreeDB refactored codec selection in `internal/compresspolicy` to remove hardcoded per-path decisions. Previously, individual code paths occasionally picked a codec directly—for example choosing fast ZSTD for large regular columnar blocks while keeping SIMD-friendly MinLZ for large string dictionaries that must be decoded in full on open. Hardcoding those picks works until a faster codec arrives or a target machine has a different CPU-to-storage ratio.

`internal/compresspolicy` replaces those special cases with four composable pieces:

- **Semantic intent presets (`BalanceProfile`):** Callers ask for an outcome rather than a raw codec ID: fastest writes, lowest read latency, balanced favoring speed, balanced, read-heavy full-section decoding, or maximum compression with bounded CPU cost.
- **One continuous cost function (`BalanceObjectiveSpec`):** Eligible candidates are ranked by a linear cost combining compressed byte ratio, encode time, decode time weighted by how many times a block is expected to be decoded (so full-read string dictionaries naturally favor fast decoders over lazily pruned data granules), and encoder working-set memory—filtered by hard floor/ceiling constraints such as minimum space saved, minimum encode throughput, maximum decode latency, read amplification, and encoder RAM.
- **Self-describing codec registry (`CodecDescriptor`):** Each built-in or pluggable codec declares which storage streams it supports (value logs, outer leaf-page logs, write-ahead log, and typed columns), block alignment and memory footprint, and static throughput priors for small (`< 64 KiB`) and large (`>= 64 KiB`) blocks. A new codec only needs to register its descriptor to enter competition automatically across every subsystem.
- **Live host calibration (`Calibrator`):** In production, lock-free EWMA timings (alpha `0.2`, ignoring tiny `< 1 KiB` samples and clamping extreme scheduler spikes) let the selector adapt to real hardware. For deterministic simulation and replay, calibration switches cleanly to exact static priors.

When background compaction or garbage collection rewrites older sealed segments, TreeDB probes a bounded sample against a `5%` minimum space-savings floor before re-encoding, so incompressible data skips wasted compression work and stays uncompressed.

## What we are watching next

- **Cutting `v0.1.26` and refreshed PyPI wheels:** The Arrow-export and compaction-memory improvements are live on `main` (`3fb6fc69` / `bc2504bf`); cutting the next release will make them the default for `pip install treedb-embedded` users.
- **Closing the remaining fresh-process extract gap on small tiers:** Polars (`0.026 s` at 10M, `0.018 s` at 1M), persistent DuckDB at 1M (`0.019 s`), and DuckDB Parquet View at 1M (`0.042 s`) still lead single-call fresh-process ClickBench extraction, giving us a clear next target for reducing open-time and cold-column decode overhead.
- **Lower-RAM wide-schema ingest and queries:** Bringing 10M Bluesky JSON ingest RSS (`11.0 GiB` forced scan with no rollup counts, `6.9 GiB` with stored rollup counts) and unconstrained 10M ClickBench query RSS (`4.9 GiB` with no `GOMEMLIMIT` or cgroup cap) closer to DuckDB's footprint would reduce the need for `GOMEMLIMIT` tuning on tight containers.

## Related reading

- [Embedding a pure-Go database inside Rust and Python with zero server](/blog/embedding-treedb-in-rust-and-python-via-go-c-shared)
- [Benchmarking embedded TreeDB in Python across 10M Bluesky JSON events and ClickBench](/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench)
- [Interactive embedded Python scorecard](/benchmarks#python-embedded)
- [Embedded bindings guide](/docs/guides/embedded-bindings)
