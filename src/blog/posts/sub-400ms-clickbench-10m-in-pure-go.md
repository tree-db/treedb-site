---
title: "Breaking 400 ms on ClickBench 10M without CGO"
slug: sub-400ms-clickbench-10m-in-pure-go
date: "2026-12-28T10:45:00Z"
author: "TreeDB Engineering"
summary: "Two rounds of pprof-driven execution work cut TreeDB's 43-query ClickBench 10M total from 424.24 ms to 383.80 ms best (441.29 ms to 401.42 ms median) without CGO on an AMD Ryzen 7 9700X (8 physical cores, 16 threads) NVMe host with optional amd64 assembly kernels enabled, with 2.15x faster Q22, 1.62x faster Q9, and 1.54x faster Q13, alongside an architectural review of CedarDB, Rayforce, and zpq."
tags: [columnar, clickbench, performance, pprof, simd, benchmarks, go]
canonical: "https://treedb.dev/blog/sub-400ms-clickbench-10m-in-pure-go"
---

High-cardinality `GROUP BY` hash aggregation and redundant string-dictionary scans kept TreeDB's 43-query ClickBench 10M total above `400 ms` on bare-metal NVMe. Profiling those bottlenecks and fixing the underlying execution paths lowered the 43-query sum from **`424.24 ms` to `383.80 ms` best** (`-9.53%`) and from **`441.29 ms` to `401.42 ms` median** (`-9.03%`) across all 43 queries with exact row-count parity.

All measurements in the first two sections run on an AMD Ryzen 7 9700X (8 physical cores, 16 threads) bare-metal host with local NVMe storage, querying 10 million ClickBench rows stored across `79` compacted columnar parts (sorted, compressed on-disk segments totaling `0.85 GiB` excluding the write-ahead log). All benchmark builds used `CGO_ENABLED=0` with TreeDB's optional `avo`-generated amd64 assembly kernels (`PREFETCHT0`, AVX2, AVX-512BW) enabled via runtime CPUID dispatch; pure-Go fallbacks exist for non-amd64 or assembly-disabled builds.

Because the baseline moved across two separate measurement runs, here is how the totals connect:

- **Earlier post baseline (`5` tries/query):** `434 ms` best / `453 ms` median (reported in [Vortex-inspired columnar encodings and compaction preemption](/blog/borrowing-vortex-columnar-ideas-for-treedb)).
- **GROUP BY profiling pass (`7` tries/query, single A/B run):** `424.24 ms` → **`398.65 ms` best** (`-6.03%`) and `441.29 ms` → **`415.64 ms` median** (`-5.81%`).
- **String-filtering and host-extraction pass (`7` tries/query, 3-round counterbalanced A/B median):** `399.24 ms` → **`383.80 ms` best** (`-3.87%`) and `414.66 ms` → **`401.42 ms` median** (`-3.20%`).

For separate 100M-row AWS EC2 `c6a.4xlarge` results (`5.64 s` hot / `10.49 s` cold, `8.42 GiB` on disk), see the [ClickBench benchmark page](/clickbench). Embedded Python `v0.1.25` 10M results (`0.563 s`) live on the [Python benchmark post](/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench).

## Faster high-cardinality `GROUP BY` and `COUNT(DISTINCT)`

Four pull requests in `tree-db/treedb` targeted the slowest aggregation shapes (measured against the pre-pass baseline commit):

| Query | Bottleneck | Before | After | Delta | PR |
| --- | --- | ---: | ---: | ---: | --- |
| `Q9` | `GROUP BY` + `COUNT(DISTINCT)` + sibling aggs | `22.44 ms` | `13.83 ms` | **`-38.4%` (`1.62×`)** | [#1842](https://github.com/tree-db/treedb/pull/1842) |
| `Q13` | Dictionary-key `COUNT(DISTINCT)` | `16.94 ms` | `10.97 ms` | **`-35.2%` (`1.54×`)** | [#1844](https://github.com/tree-db/treedb/pull/1844) |
| `Q18` | 3-key `(UserID, minute, SearchPhrase)` `GROUP BY` | `42.52 ms` | `37.98 ms` | **`-10.7%`** | [#1843](https://github.com/tree-db/treedb/pull/1843) |
| `Q33` | High-cardinality `URL` `GROUP BY` (combined) | `27.30 ms` | `25.32 ms` | **`-7.2%`** | [#1841](https://github.com/tree-db/treedb/pull/1841) |
| `Q34` | High-cardinality `URL` `GROUP BY` + outer proj. (combined) | `27.49 ms` | `25.50 ms` | **`-7.2%`** | [#1841](https://github.com/tree-db/treedb/pull/1841) |
| `Q32` | Near-unique `(WatchID, ClientIP)` `GROUP BY` | `38.43 ms` | `36.94 ms` | **`-3.9%`** | [#1843](https://github.com/tree-db/treedb/pull/1843) |

Each PR addressed a concrete memory or CPU mismatch:

1. **Zero-copy 8-byte dictionary handles in `COUNT(DISTINCT)` (`#1844`).** Previously, partitioned `COUNT(DISTINCT)` copied string bytes twice: first into Phase-1 partition buffers (`15.5%` flat CPU), then into the Phase-2 key arena. Encoding immutable dictionary entries as `(refID<<32)|code` and borrowing directly from each part's pinned string dictionary memory arena removed both copies and cut `Q13` by `35.2%` (`1.54×`).
2. **256-slot L1 `key → groupIdx` cache and hoisted sibling accumulators (`#1842`).** Replacing a 1-entry MRU cache and 10M per-row aggregate type switches with a stack-allocated 256-slot direct-mapped cache and hoisted `[]int64` slices cut `Q9` by `38.4%` (`1.62×`).
3. **Shared uniqueness detection and 32-bucket L1 staging (`#1843`).** On `Q32`, 16 workers independently wasted `3 × 16 = 48` local pre-aggregation windows discovering that `WatchID` is globally unique. Four changes cut `Q18` by `10.7%` and `Q32` by `3.9%`: workers now share near-unique observations atomically (only while no worker has observed a useful pre-aggregation collapse, so skewed data stays enabled), probe batch-local dictionary codes in a `2 KiB` stack tag table (`>= 245/256` distinct), take a dense run-length pre-aggregation fast path, and stage 3-key `(Int64, lookup-table Int64, Dict)` entries into 32 L1/dTLB-friendly radix buckets.
4. **Prefetching only for DRAM-cold string arenas (`#1841`).** Issuing `avo`-generated 8-pointer `PREFETCHT0` hints on cross-part hit candidates overlapped DRAM fetches across hardware miss-status holding registers (MSHRs), cutting `Q33` by `5.5%` (`27.30 ms → 25.80 ms`) and `Q34` by `6.5%` (`27.49 ms → 25.70 ms`) in isolation (reaching `-7.2%` on both in the combined stack table above).

Two plausible ideas failed measurement and were rejected:

- **Software prefetching on L2-resident integer hash tables regressed `Q32` by `+5.4%` (`38.09 ms → 40.14 ms`).** With 1,024 radix partitions, each `Q32` partition table (`~430 KiB`) already fits in L2 cache, so staging 8-element pointer arrays cost more cycles than an L2 hit.
- **Extra 16-bit hash tags on integer-plus-string hash entries saved `0.0 ms`.** Exact 64- and 128-bit integer key comparisons already filter nearly all 8-bit Swiss-table `H2` collisions before touching string dictionary references.

## Lazy string filtering and host-extraction fast paths

After the `GROUP BY` changes, the slowest queries on the 10M dataset were `Q18` (`36.89 ms`), `Q32` (`36.44 ms`), `Q28` (`36.05 ms`), `Q33` (`25.21 ms`), `Q34` (`25.08 ms`), and `Q22` (`20.44 ms`). Profiling `Q22`, `Q28`, and `Q20` exposed three concrete wastes.

A counterbalanced 3-round A/B on the same compacted `79`-part database (`0.85 GiB` WAL-excluded on disk; `9.90 s` load, `12.40 s` compact, `7` tries/query, `43/43` exact row parity) produced:

| Metric (ClickBench 10M, 3 rounds × 7 tries) | Before | After | Delta | PR |
| --- | ---: | ---: | ---: | --- |
| Sum of 43 best latencies (3-round median) | `399.24 ms` (`396.83`–`399.61`) | **`383.80 ms`** (`383.19`–`386.24`) | **`-15.45 ms` (`-3.87%`)** | [#1855](https://github.com/tree-db/treedb/pull/1855), [#1856](https://github.com/tree-db/treedb/pull/1856) |
| Sum of 43 median latencies (3-round median) | `414.66 ms` (`411.19`–`416.60`) | **`401.42 ms`** (`397.93`–`402.03`) | **`-13.25 ms` (`-3.20%`)** | [#1855](https://github.com/tree-db/treedb/pull/1855), [#1856](https://github.com/tree-db/treedb/pull/1856) |
| `Q22` (`SearchPhrase <> ''`, `Title` & `URL` `LIKE`) | `20.43 ms` | **`9.50 ms`** | **`-10.93 ms` (`-53.5%`, `2.15×`)** | [#1856](https://github.com/tree-db/treedb/pull/1856) |
| `Q28` (`REGEXP_REPLACE(Referer, ...)` + `AVG(length)`) | `35.22 ms` | **`31.07 ms`** | **`-4.15 ms` (`-11.8%`)** | [#1855](https://github.com/tree-db/treedb/pull/1855) |
| `Q20` (`COUNT(*) WHERE URL LIKE '%google%'`) | `10.21 ms` | **`9.29 ms`** | **`-0.92 ms` (`-9.0%`)** | [#1856](https://github.com/tree-db/treedb/pull/1856) |
| `Q23` (`URL LIKE '%google%' ORDER BY EventTime LIMIT 10`) | `10.33 ms` | **`10.06 ms`** | **`-0.27 ms` (`-2.6%`)** | [#1856](https://github.com/tree-db/treedb/pull/1856) |

What moved each query:

- **`Q22` (`20.43 ms → 9.50 ms`).** Across all `79` parts, uncompressed in-memory `Title` dictionary arenas total `440.3 MB` (`2.61M` entries, `1,813` matching `'Google'`) and `URL` dictionary arenas total `388.7 MB` (`3.68M` entries, only `49` matching `'.google.'`). (On disk, compression keeps the entire 10M database at `0.85 GiB`.) Previously, partitioned `COUNT(DISTINCT)` eagerly scanned both dictionaries and spent `11.9%` of CPU widening `uint32` dictionary codes to `int64`. Evaluating `SearchPhrase <> ''` and `Title LIKE '%Google%'` first lets `URL NOT LIKE '%.google.%'` run lazily on surviving rows and skip nearly all `URL` scans. Keeping `uint32` dictionary codes end-to-end, including for sibling string aggregates `MIN(URL)` and `MIN(Title)`, eliminated the widening cost and fixed a fallback that initially regressed `Q22` back to `21.2 ms`.
- **`Q28` (`35.22 ms → 31.07 ms`).** Inspecting all `79` parts revealed two properties of `Referer`: **61 of 79 parts** contain at least one `'\n'` inside a value, and **82.6%** of consecutive dictionary entries (`2,721,392 / 3,294,824`) share the exact same extracted host (`5.8×` collapse). An uncached dictionary newline scan (`8.9%` CPU) returned `false` on those 61 parts, sending them out of the hoisted `Q28` loop into closure dispatch and per-URL newline scans (`15.05%` total CPU in `bytes.IndexByte`). Caching a tri-state newline flag on each cached dictionary, hoisting newline-bearing parts into the same loop, inlining a short-tail (`<= 32 B`) SWAR (SIMD Within A Register) newline check during host extraction, and adding a 1-entry MRU cache (last extracted host and group index) cut `bytes.IndexByte` CPU from `15.05%` to `1.37%` and hash-table lookup/insert CPU from `15.30%` to `9.28%`.
- **`Q20` (`10.21 ms → 9.29 ms`).** The count-only path spent `27.9%` of CPU inside scalar zone-predicate `LIKE` evaluation across `388.7 MB` of uncompressed `URL` dictionary arenas before the SIMD lookup-table pass scanned the exact same bytes again, plus `8.8%` widening `uint32` dictionary codes. Skipping redundant `LIKE` zone checks when a dictionary predicate handles the column and keeping `uint32` codes eliminated both passes.
- **AVX-512BW 3-byte substring prefilter.** On `URL` arenas, our 2-byte `g___l` prefilter produced **`48,687` false positives for `49` real `'.google.'` matches** (`994:1`). An `avo`-generated 2×-unrolled (`128 B/iter`) AVX-512BW kernel checks a third byte lazily only when the first two bytes match in a 64-byte lane. On our test host, `Q20` is now DRAM-bandwidth bound (`~42 GB/s` reading `388.7 MB` in `9.29 ms`), so the `9.0%` gain came mostly from removing the duplicate scan and code widening rather than wider SIMD lanes.

## Lessons from CedarDB, Rayforce, and zpq

We also audited three recent official ClickBench submissions and their public architectures/source code to identify the next general speedups for TreeDB:

| Engine (submission) | Hardware (rows) | Disk / load | Hot sum | Key architectural edge |
| --- | --- | --- | ---: | --- |
| **CedarDB** (`2026-12-21`) | `c8g.metal-48xl` (100M) | `7.90 GB` / `33 s` | `1.479 s` | LLVM JIT fusion, FSST string compression, 16-bit Bloom tags in hash pointers, `io_uring` |
| **Rayforce** (`2026-12-15`) | `c8g.metal-48xl` (100M) | `20.98 GB` / `83 s` | `1.327 s` | Global symbol dictionaries (`Q18: 2 ms`, `Q33`/`Q34: 18 ms`), shared atomic `LIKE` table, bytecode DAG |
| **zpq** (`2026-12-12`, `v0.7.0`) | `c6a.4xlarge` (100M Parquet) | `14.78 GB` / `0 s`* | `25.300 s` | Count-min / key-census top-k, threshold top-k across dicts, compact 8-byte text handles |

*\*`zpq` queries Parquet files directly without an ingest step. For reference on the same `c6a.4xlarge` instance class and 100M dataset (prior to the changes in this post), TreeDB's published baseline is `5.64 s` hot / `10.49 s` cold (`8.42 GiB` on disk).*

Four techniques from those three systems stand out as high-leverage, pure-Go fits for TreeDB (details from [zpq's optimization notes](https://zpq.chicagobuss.dev/optimizations.html), Rayforce's `fused_pred.c`, and CedarDB's blog posts):

1. **Certified sketch / census top-k for `GROUP BY ... ORDER BY COUNT(*) DESC LIMIT k` (zpq).** On `Q33` and `Q34` (`25 ms` each, `13%` of our 10M suite), TreeDB groups all ~`1.8M` distinct URLs only to return `10` rows. A fixed-memory 1-row count-min pass or 8-byte `(48-bit hash, 16-bit count)` key census proves a conservative frequency cutoff so Pass 2 only groups heavy-hitter hashes, falling back to full grouping only if the proof fails.
2. **Count-ranked two-stage aggregation (zpq).** For `GROUP BY ... ORDER BY COUNT(*) DESC LIMIT 10` queries with expensive side aggregates (`COUNT(DISTINCT UserID)`, `MIN(URL)`, `MIN(Title)`), finding the top-k keys by count first avoids tracking distinct sets and string extrema for discarded groups.
3. **Shared cross-worker atomic 3-state `LIKE` LUT (Rayforce).** When work-stealing assigns multiple granules of the same large part to different workers, TreeDB's per-worker lazy `LIKE` cache can test the same dictionary code more than once. Sharing a lock-free atomic byte lookup table across workers reduces duplicate evaluations; two workers racing on the same untested entry may still compute the idempotent verdict concurrently before either publishes it, after which subsequent granules reuse the cached byte.
4. **Compact hash tags and FSST-compressed cold dictionaries (CedarDB and zpq).** FSST (Fast Static Symbol Table) compresses strings with fast dictionary-based decoding. Packing 16-bit hash tags directly into slot entries (mirroring CedarDB's 10-instruction join probe) and applying FSST inside cold-tier dictionary arenas (`Q20`/`Q22`/`Q28` cold EBS reads) cuts both cache footprint and I/O volume, while keeping uncompressed dictionary arenas hot in RAM for memory-resident `LIKE` and `LENGTH` scans.

## Scope and trade-offs

- **Dataset and host scope:** All optimization timings above ran on 10M ClickBench rows on an AMD Ryzen 7 9700X (8 physical cores, 16 threads) bare-metal NVMe host with `CGO_ENABLED=0` and optional amd64 assembly kernels enabled. Competitor figures in the table come from official 100M-row ClickBench JSON files on `c8g.metal-48xl` (CedarDB, Rayforce) and `c6a.4xlarge` (zpq) and are **not** directly comparable wall-time ratios against our 10M run.
- **Global dictionary trade-off:** Rayforce hits `18 ms` on 100M `Q33`/`Q34` by materializing a global symbol dictionary across `URL` (`20.98 GB` on disk, `83 s` load, `44 s` cold `Q20`–`Q24`). TreeDB intentionally skips global-dictionary materialization on ultra-high-cardinality sparse string columns like `URL` to keep durable footprint compact (`0.85 GiB` on 10M; `8.42 GiB` on 100M) and compaction fast (`12.40 s` on 10M).
- **Next targets:** In the 3-round counterbalanced A/B after both passes, the top five queries on ClickBench 10M are `Q18` (`37.5 ms`), `Q32` (`36.6 ms`), `Q28` (`31.1 ms`), `Q33` (`25.2 ms`), and `Q34` (`25.2 ms`). Census and threshold top-k (Three-Phase Uniform Threshold, TPUT) on `Q33` and `Q34` are the clearest path toward sub-`350 ms`.

## Related notes

- [Borrowing columnar encoding and SIMD ideas from Vortex for TreeDB](/blog/borrowing-vortex-columnar-ideas-for-treedb)
- [ClickBench 100M results on AWS EC2 c6a.4xlarge](/clickbench)
- [Benchmarking embedded TreeDB in Python on JSONBench and ClickBench](/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench)
