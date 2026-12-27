---
title: "Borrowing columnar encoding and SIMD ideas from Vortex for TreeDB"
slug: borrowing-vortex-columnar-ideas-for-treedb
date: "2026-12-27"
author: "TreeDB Engineering"
summary: "How we audited Vortex's columnar encoding and pushdown ideas, prototyped each against TreeDB's pure-Go storage engine, and shipped 15 PRs that cut ClickBench 10M compaction time by 2.44x and durable footprint by 7.05%."
tags: [columnar, compression, simd, clickbench, benchmarks]
canonical: "https://treedb.dev/blog/borrowing-vortex-columnar-ideas-for-treedb"
---

Columnar storage engines often leave both disk space and compaction CPU on the table because they treat every column of the same SQL type identically. A run-heavy integer status column gets delta-encoded next to a random 64-bit user ID, a 2-decimal price column gets stored as raw IEEE-754 floats, and a skewed low-cardinality string column pays fixed 16-bit or 32-bit dictionary codes even when 95% of rows hit a handful of values.

We recently audited [Vortex](https://github.com/vortex-data/vortex) to see which of its lightweight columnar encodings and SIMD pushdown techniques could improve TreeDB's pure-Go analytical engine (`treedb.dev`) without breaking TreeDB's fixed 8,192-row granule layout or adding CGo dependencies. Rather than porting ideas blindly, we prototyped each candidate against TreeDB's existing codecs, rejected the ones that did not beat our baselines, and shipped 15 pull requests through `tree-db/treedb@93924b9d`.

On a 10M-row ClickBench A/B benchmark on bare-metal NVMe (`host111`, 16-core AMD), activating the resulting `AutoCodec` logical encoding selection and AVX2 dictionary code-range pushdown cut compaction time by **2.44x** (`32.42 s` to `13.28 s`), reduced post-compact WAL-excluded disk footprint by **7.05%** (`979.28 MB` to `910.27 MB`), and passed all 43 ClickBench queries with aggregate warm median latency nearly unchanged (`0.457 s` to `0.453 s` sum across `Q0`–`Q42`, `0.437 s` best-latency sum on both).

## What we prototyped and shipped

Six mechanisms survived empirical prototyping and were wired into TreeDB's `internal/typedcolumn`, `internal/typedkernel`, `internal/compresspolicy`, and `collections` packages:

| Mechanism | Isolated microbenchmark gain | Hardware | Source commit |
| --- | --- | --- | --- |
| Pure integer RLE (`EncodingInt64RLE`) | `0.052 B/row` (`20.74x` smaller than Pcodec on run-heavy `int64`); `29.7x` faster `CountSum`, `27.2x` faster `RangeCount` | `host171` | `01989f2c`, `0eee31e7` |
| Lossless Adaptive Lossless floating-Point mode (`ModeALP = 4` in Pcodec v1) | `7.6x` faster decode on 2-decimal floats; `13.9x` smaller and `33.2x` faster on skewed heavy-hitter floats; never larger than legacy Pcodec | `host171` | `0e3a69ce` |
| Patched Frame-of-Reference dictionary codes (`EncodingUint32PFOR`) + frequency-ordered codes | `0.655 B/row` (`6.10x` vs `uint32`, `3.05x` vs `uint16`); `2.82x` smaller under `AutoCodec` (`0.7081 B/row` on skewed codes); `5,996 MB/s` decode | `host111` (16c AMD) | `2da06189`, `5667bcd2` |
| Fused pure-AVX2 range masks (`FilterUint8/16RangeMask`, `Count/SelectUint32CodeRange`) | `8.06x`–`8.15x` mask kernel speedup (`85.5`–`155.0 GB/s`, avoiding BMI2 `PEXT`); `19.7x`–`29.2x` faster granule code-range count (`99.92`–`149.1 ns`, `0 allocs/op`) and `22.1x`–`28.0x` faster select | `host111` | `3f5ccac9`, `b4bb4e49`, `93924b9d` |
| Hellerstein cost-weighted adaptive conjunct reordering | `4.26x` faster on skewed multi-predicate queries (`0 allocs/op`) | `host171` | `7dcb27af` |
| `best_so_far` early-exit codec selection (`ShouldSkipExpensiveColumnarTrial`) | `2.03x` faster 64 KiB `AutoCodec` selection with `0%` size regret (`3.104 ns/op` gate) | `host111` | `3022bf87`, `0eee31e7` |

Each encoding was required to preserve TreeDB's fail-closed corruption guards and zero-allocation scan paths. For `EncodingUint32PFOR`, that meant adding a shared header-vs-column cardinality cross-check across both image decoding and attached-payload validation (`68ac9ff2`), plus lexical-order guards so ordered string range predicates only push down when the dictionary is proven sorted (`badafb4b`).

For the AVX2 range-mask kernels, we avoided BMI2 `PEXT` (which suffers high latency on pre-Zen 3 AMD microarchitectures) and wrote pure-AVX2 unsigned range comparisons that emit packed bitmasks directly from 8-bit and 16-bit dictionary code lanes. When a sorted-dictionary string predicate resolves to a contiguous interval `[lowCode, highCode]`, `scanTypedColumnStringPreparedPartWithVisibility` now dispatches directly to `SelectDictionaryCodeRange` instead of allocating a code-set bitmap and doing scalar per-row bitset probes (`93924b9d`).

## What we rejected after prototyping

Three Vortex ideas did not fit TreeDB's architecture and were explicitly left out:

- **Recursive expression trees on encoded arrays.** TreeDB's query executor operates on flat 8,192-row granules with typed Go kernels and zero-allocation selection vectors. Introducing a generic recursive expression evaluator added virtual dispatch overhead on hot scan loops without improving selectivity over TreeDB's existing predicate pushdown.
- **Variable-length nested layout trees.** TreeDB's zone maps, visibility bitmasks, and late-materialized row fetches rely on aligned 8,192-row granule boundaries across all columns in a part. Keeping fixed granule boundaries while allowing each granule to pick its own logical encoding gave us the compression wins without complicating cross-column row alignment.
- **Unconditional ALP on arbitrary binary floats.** ALP shines on decimal-scaled values (prices, percentages, rounded sensor readings), but random IEEE-754 mantissas produce high exception rates. Embedding `ModeALP = 4` as a candidate mode inside PCO v1 lets each granule fall back to standard PCO or raw floats whenever decimal scaling does not win.

## The activation seam: why microbenchmarks are not enough

After the first 13 PRs merged, every microbenchmark in `internal/typedcolumn` and `internal/typedkernel` was green, yet live `collections` workloads had not seen the gains. Auditing `buildTypedColumnAdapterPartFromPreparedBatch` in `collections/typed_column_adapter.go` revealed why: under `AutoCodec: true`, the adapter only cleared the pre-populated default encoding for `float32_vector` columns. Non-nullable `int64`, native `float32`/`double`, and low-cardinality `string` columns still passed static defaults (`EncodingDeltaVarint`, `EncodingRawFloat32`/`EncodingRawFloat64`, and `EncodingLowCardinalityUint32`), causing `typedcolumn.BuildColumnPart` to bypass automatic logical encoding selection.

Clearing those defaults under `AutoCodec: true` (`e273d98d`) immediately surfaced four integration bugs that unit tests on isolated packages had not caught:

1. **Per-block heterogeneous encodings.** Under `AutoCodec`, block 0 of an `int64` column might select `EncodingInt64RLE` while block 1 selects `EncodingRawInt64` or `EncodingDeltaBitpack`. Production layout validation previously allowed per-block encoding switches only for `float32_vector` columns and rejected heterogeneous scalar and low-cardinality columns on reopen.
2. **Mixed raw and compressed `int64` streaming certification.** When an `int64` column mixed an uncompressed `EncodingRawInt64` block with an `EncodingInt64RLE` block, layout certification cleared both `DirectViewCertified` and `StreamingCertified`, causing prepared `SUM` aggregates to fail closed. Updating `columnPartContractLayoutForBlocks` and `validateTypedColumnPreparedInt64AggregatePart` certified heterogeneous scalar `int64` parts for streaming granule reductions in both block orders while keeping `DirectViewCertified` false.
3. **Semantic encoding registration.** `EncodingInt64RLE` was missing from `columnsemantics.Encodings()` and `columnlayout.CapabilitiesFor`, which caused semantic planning to reject RLE-encoded columns on `SUM` and ordered-range queries.
4. **Native float `EncodingPCO` reader and cache parity.** Seven downstream read, granule-cache, row-fetch, and compaction-merge paths still hardcoded `EncodingRawFloat32` or `EncodingRawFloat64` even though `GranuleReader.DecodeFloat32Into` and `DecodeFloat64Into` already decoded `EncodingPCO` (including `ModeALP`). Updating those call sites and relaxing the row-fetch block-cache guard for native float PCO blocks unlocked full end-to-end parity while keeping mmap direct views raw-only.

## End-to-end ClickBench 10M A/B results

To isolate the exact end-to-end impact of activating these encodings and the AVX2 dictionary code-range fast path without confounding unrelated commits, we ran a 2-commit A/B comparison on `host111` (16-core AMD, local NVMe, exclusive compute lease) between `tree-db/treedb@c5b70d3c` (the exact parent of the activation PR) and `tree-db/treedb@93924b9d`.

Both binaries were built from `tree-db/treedb-bench/cmd/clickbench_treedb` and run against the same 10M-row ClickBench dataset (16 gzipped TSV shards, `hits_*.tsv.gz`) with `-engine column -omit-pk-index -compact -compact-compression auto -compact-auto-profile balanced -tries 5`:

| Metric (ClickBench 10M, `host111`, 5 tries/query) | Before (`c5b70d3c`) | After (`93924b9d`) | Delta |
| --- | --- | --- | --- |
| Ingest wall time (`load_seconds`) | `9.64 s` | `9.82 s` | `+0.18 s` (`+1.8%`) |
| Compaction wall time (`compaction_seconds`) | `32.42 s` | `13.28 s` | **`2.44x` faster** (`-59.0%`) |
| Combined ingest + compact wall time | `42.06 s` | `23.10 s` | **`1.82x` faster** (`-45.1%`) |
| Pre-compact durable disk (WAL-excluded) | `1,110.07 MB` | `1,020.42 MB` | **`-89.65 MB` (`-8.08%`)** |
| Post-compact durable disk (`79` parts, WAL-excluded) | `979.28 MB` | `910.27 MB` | **`-69.01 MB` (`-7.05%`)** |
| Queries passed (`Q0`–`Q42`) | `43 / 43` | `43 / 43` | `0` failures |
| Sum of 43 warm best query latencies | `0.437 s` | `0.437 s` | `0.000 s` (parity) |
| Sum of 43 warm median query latencies | `0.457 s` | `0.453 s` | `-0.004 s` (`-0.9%`) |

Two mechanisms explain the **2.44x** compaction speedup. First, `EncodingInt64RLE` and `EncodingUint32PFOR` shrink run-heavy integer and skewed string granules before general-purpose compression runs. Second, once a lightweight logical codec already compresses a granule below the policy threshold, `ShouldSkipExpensiveColumnarTrial` skips redundant ZSTD and LZ4 trials without losing compression ratio.

### Scope and workload caveats

ClickBench `hits` is dominated by integer IDs, timestamps, flags, and low- to high-cardinality strings. It exercises `EncodingInt64RLE`, `EncodingUint32PFOR`, early-exit `AutoCodec`, and dictionary range scans directly, while `ModeALP` (`EncodingPCO`) primarily benefits workloads with native `float32` and `double` decimal columns (such as financial ticks, pricing tables, or rounded telemetry) rather than `hits`. Warm query latency on ClickBench 10M is already sub-half-second across all 43 queries combined (`0.453 s` median sum), so the headline end-to-end wins on this dataset are smaller durable storage (`-7.05%` post-compact) and substantially faster compaction (`2.44x`).

## Related notes

For embedded Python ClickBench and JSONBench benchmarks on the same engine, see [benchmarking embedded TreeDB in Python on JSONBench and ClickBench](/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench).
