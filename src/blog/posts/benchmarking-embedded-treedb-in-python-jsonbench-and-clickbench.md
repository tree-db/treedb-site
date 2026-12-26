---
title: "Benchmarking Embedded TreeDB in Python Across 10M Bluesky JSON Events and ClickBench"
slug: benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench
date: "2026-12-26T13:00:00Z"
author: "TreeDB Engineering"
summary: "Reproducible Python benchmarks comparing embedded TreeDB against persistent DuckDB 2.0.1, Polars 2.2.0, DuckDB file views, and SQLite 3.46.1 across 10M Bluesky JSON events, 10M ClickBench rows, mixed OLTP, Arrow export, and 4 GiB cgroup caps."
tags: [benchmarks, python, jsonbench, clickbench, embedded, duckdb]
canonical: "https://treedb.dev/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench"
---

If you work with local Parquet or NDJSON files in Python, the usual benchmark story only measures one slice of the job, such as zero-ETL scans over static files or single-row lookups in SQLite. Real local-first applications mix all four: loading raw files durably, running repeated analytical SQL or JSON aggregations, pulling large projected tables into Python via Arrow, and serving concurrent point lookups and durable single-row inserts.

This post walks through the reproducible Python benchmark suite in [`tree-db/treedb-bench/benchmarks/python_embedded`](https://github.com/tree-db/treedb-bench/tree/15da8b3f9be4dfb2e93863f1034b20e373bd4af7/benchmarks/python_embedded) (rendered interactively at [treedb.dev/benchmarks#python-embedded](/benchmarks#python-embedded)), covering **10M and 1M Bluesky Firehose JSON events**, **10M and 1M ClickBench web analytics rows**, mixed OLTP, Arrow export, and hard `4 GiB` container memory caps.

## Shared host, build split, and measurement terms

All runs executed on the same **10-core Intel Core Ultra 5 225F** (`30.4 GiB` RAM, NVMe SSD, Linux `x86_64`, Python `3.14.4`) in isolated child processes on a warm Linux page cache (dropping OS caches requires root). Four definitions apply to every table below:

- **Builds:** Full multi-engine ClickBench and `4 GiB` cgroup baselines use released TreeDB `v0.1.25` (`f6cac9a6`, `treedb-integrations@d5de4f7f`, executed by `treedb-bench@e8e5d92d` with frozen outputs archived at `treedb-bench@5cfee9f2`). The Bluesky JSONBench suite and ClickBench Arrow-export/compaction-memory updates use unreleased `main` (`treedb@3fb6fc69`, `treedb-integrations@bc2504bf`, `treedb-bench@15da8b3f`).
- **Query, extract, and OLTP timing:** Analytical queries run 3 warm tries and sum per-query medians. Arrow extract returns `1,000,000` rows (the full table on 1M tiers; a 1M-row slice on 10M tiers): 3-try warm medians on JSONBench (`did, time_us, kind, event, operation`) and a single fresh-process call (cold engine cache on a warm OS page cache, labeled `fresh`) on ClickBench (8 columns, ~152 MiB; Polars collects a native `DataFrame` without Arrow conversion). Mixed OLTP times `1,000` random point lookups and `1,000` durable single-row inserts with per-commit fsync (`command_wal_durable` for TreeDB; `WAL/FULL` for SQLite).
- **Disk and compression ratios:** `WAL-excl` measures durable storage excluding TreeDB's `4.0 MiB` write-ahead log alongside full directory size (`total`); JSON compression ratios divide raw NDJSON input bytes by `WAL-excl` disk. For DuckDB and SQLite, WAL is empty after checkpoint or `VACUUM`.
- **JSON storage and read mode:** *Lossless storage* retains every complete raw JSON document on disk while shredding five queried paths into typed columns, and *forced scan* disables stored aggregate counts so every query scans those typed columns directly. TreeDB reopens compacted stores with `read_only=True` for analytical queries and Arrow export (on 64-bit hosts, the columnar block cache defaults to `1.5 GiB`, trimmed under `GOMEMLIMIT`).

## 10M Bluesky JSON events on `main`

The 10M-event JSONBench tier loads `10,000,000` valid Bluesky Firehose events (`4.52 GiB` / `4,633.4 MiB`, `4,858,503,609 bytes` NDJSON, with 6 malformed upstream Jetstream lines filtered uniformly before ingest). TreeDB keeps each full raw JSON object losslessly (`document_format="json"`, `retained_payload="non-column"`) while shredding the five queried paths (`did`, `time_us`, `kind`, `commit.collection` aliased as `event`, and `commit.operation`) into compressed typed columns sorted by `time_us`.

Persistent DuckDB stores raw `JSON` text and parses JSON paths at query time, while Polars streams raw NDJSON from disk on every query. Shredding those five paths once at ingest lets TreeDB forced scan finish all five warm queries in **`0.036 s`** (**`247×` faster** than persistent DuckDB's `8.873 s` and **`219×` faster** than Polars's `7.869 s`) inside **`1,048.5 MiB`** `WAL-excl` disk (**`2.57×` less** than DuckDB's `2,698.5 MiB`). Both TreeDB modes ingest JSON across 10 parallel workers; stored counts flushes smaller parts during load (`6.9 GiB` vs. `11.0 GiB` load RSS) and builds rollup metadata during compaction (`7.4 GiB` vs. `2.7 GiB` compact RSS) so collection-count and hourly-activity queries skip column scans. Every query matched persistent DuckDB's UTC result hash.

| Engine & Durability | Load / Compact | Compacted Disk | 5 Warm Queries | 1M Extract |
| --- | ---: | ---: | ---: | ---: |
| **TreeDB (`main` · forced scan)** · Durable WAL | **7.34 s** (11.0 GiB) / 1.76 s (2.7 GiB) | **1,048.5 MiB** (4.42×) | **0.036 s** (731 MiB RSS) | **0.012 s** warm Arrow |
| **TreeDB (`main` · stored counts)** · Durable WAL | **7.04 s** (6.9 GiB) / 3.17 s (7.4 GiB) | 1,049.7 MiB (4.41×) | **0.025 s** (788 MiB RSS) | **0.012 s** warm Arrow |
| DuckDB `2.0.1` · Durable JSON | 22.05 s (6.5 GiB) / 0.04 s chkpt | 2,698.5 MiB (1.72×) | 8.873 s (3.6 GiB RSS) | 0.333 s warm Arrow |
| Polars `2.2.0` · Ephemeral NDJSON | Lazy scan bind | 4.52 GiB raw input | 7.869 s (5.2 GiB RSS) | 0.205 s warm Arrow |
| DuckDB JSON View · Ephemeral NDJSON | 0.038 s view bind | 4.52 GiB raw input | 12.095 s (1.5 GiB RSS) | 1.505 s warm Arrow |

TreeDB's total directory size including the `4.0 MiB` WAL is `1,052.5 MiB` (forced scan) and `1,053.7 MiB` (stored counts); Arrow extract peak RSS was `467 MiB` (forced scan), `448 MiB` (stored counts), `1.7 GiB` (DuckDB), `1.1 GiB` (Polars), and `472 MiB` (DuckDB JSON View). Speedups versus persistent DuckDB are `247×` (forced scan) and `358×` (stored counts).

Breaking down all five per-query warm medians shows that TreeDB's advantage is not limited to pre-aggregated counts (DuckDB JSON View, omitted from this 4-engine column view to keep desktop tables compact, ranged from `1.0319 s` to `3.2791 s`, totaling `12.0948 s`):

| Query (10M Events) | TreeDB (scan) | TreeDB (counts) | DuckDB | Polars |
| --- | ---: | ---: | ---: | ---: |
| Events by collection | 0.0011 s | **0.0004 s** | 0.4564 s | 1.3775 s |
| Distinct authors by collection | 0.0110 s | **0.0105 s** | 2.6173 s | 1.7945 s |
| Posts, reposts and likes by hour | 0.0100 s | **0.0005 s** | 2.6131 s | 1.5483 s |
| First three authors to post | 0.0004 s | **0.0002 s** | 1.5585 s | 1.5788 s |
| Longest posting spans by author | 0.0134 s | **0.0131 s** | 1.6281 s | 1.5703 s |
| **Sum of 5 warm medians** | **0.0360 s** | **0.0248 s** | 8.8734 s | 7.8695 s |

## 1M Bluesky JSON events with SQLite and mixed OLTP

At `1,000,000` events (`458.5 MiB`, `480,778,277 bytes` NDJSON), the suite adds SQLite `3.46.1` in durable `WAL/FULL` mode (`json_extract`) and times mixed JSON OLTP (`1,000` random point lookups and `1,000` durable single-row JSON inserts in autocommit mode). All six configurations matched persistent DuckDB on all five queries.

| Engine & Durability | Load / Compact | Compacted Disk | 5 Warm Queries | 1k OLTP & 1M Extract |
| --- | ---: | ---: | ---: | ---: |
| **TreeDB (`main` · forced scan)** · Durable WAL | 1.23 s (3.9 GiB) / 0.30 s (652 MiB) | **103.4 MiB** (4.43×) | **0.0062 s** (230 MiB) | 0.021 s / **0.173 s** · **0.013 s** Arrow |
| **TreeDB (`main` · stored counts)** · Durable WAL | **1.13 s** (3.4 GiB) / 0.62 s (1.6 GiB) | 104.2 MiB (4.40×) | 0.0077 s (255 MiB) | 0.031 s / 0.184 s · **0.013 s** Arrow |
| DuckDB `2.0.1` · Durable JSON | 2.85 s (1.5 GiB) / 0.04 s chkpt | 241.0 MiB (1.90×) | 0.919 s (910 MiB) | 0.273 s / 0.723 s · 0.276 s Arrow |
| SQLite `3.46.1` · WAL/FULL | 1.75 s (87 MiB) / 1.30 s `VACUUM` | 501.7 MiB (0.91×) | 5.654 s (85 MiB) | **0.0026 s** / 0.251 s · 1.812 s Arrow |
| Polars `2.2.0` · Ephemeral NDJSON | Lazy scan bind | 458.5 MiB raw input | 0.797 s (762 MiB) | n/a · 0.208 s Arrow |
| DuckDB JSON View · Ephemeral NDJSON | 0.038 s view bind | 458.5 MiB raw input | 1.322 s (1.1 GiB) | n/a · 0.358 s Arrow |

In the rightmost column, the first pair reports `1k lookups / 1k inserts` and the final value is warm 1M-row Arrow export (for SQLite, JSONBench converts `fetchall()` rows into a PyArrow table, labeled `sqlite_fetchall_to_arrow`). Total disk including TreeDB's `4.0 MiB` WAL is `107.4 MiB` (forced scan) and `108.2 MiB` (stored counts). Speedups versus persistent DuckDB are `149×` (forced scan) and `119×` (stored counts). SQLite leads point lookups via in-process C B-tree reads (`0.0026 s` vs. TreeDB's `0.021 s`), while TreeDB leads durable single-row JSON inserts (`0.173 s` vs. SQLite's `0.251 s` and DuckDB's `0.723 s`). At 1M events, stored-counts metadata adds slight overhead on the distinct-authors query, raising the 5-query total from `0.0062 s` to `0.0077 s`.

## 10M and 1M ClickBench rows on released `v0.1.25`

For wide structured analytics, the benchmark uses ClickBench's 105-column `hits.parquet` prefix slices (`10,000,000` rows, `1.37 GiB`; and `1,000,000` rows, `113.7 MiB`). TreeDB (`profile="command_wal_durable"`, `sizing="columnar"`) and persistent DuckDB ran in crash-durable mode, while Polars and DuckDB Parquet View scanned Parquet directly.

All 43 ClickBench queries passed final-try canonical parity against persistent DuckDB (`129` pairs = `3 comparators × 43 queries` on uncapped runs; `86` pairs = `2 comparators × 43 queries` on the `4 GiB` capped runs), with accepted tie-sensitive row-ordering warnings on `LIMIT`/`OFFSET` queries lacking full tie-breakers (including `Q22` on 1M rows). ClickBench tables call out **`Q22`** (ranking search phrases for titles matching `%Google%` outside `.google.` URLs), which stresses compressed string-dictionary decoding.

| Engine & Durability (10M rows) | Load / Compact | Compacted Disk | 43 Warm Queries | 1k OLTP & 1M Extract |
| --- | ---: | ---: | ---: | ---: |
| **TreeDB `v0.1.25`** · Durable WAL | 13.83 s (3.4 GiB) / 10.48 s (8.45 GiB) | **918.4 MiB** (922.4 total) | **0.563 s** (`Q22` 0.026 s) | **0.021 s** / **0.188 s** · 0.223 s fresh |
| DuckDB `2.0.1` · Durable | **9.91 s** (8.5 GiB) / no compact | 1.7 GiB | 1.649 s (`Q22` 0.060 s) | 0.260 s / 0.900 s · 0.073 s fresh |
| Polars `2.2.0` · Ephemeral Parquet | 0.0001 s bind (64.5 MiB) | 1.37 GiB raw input | 2.546 s (`Q22` 0.119 s) | n/a · **0.026 s** DataFrame |
| DuckDB Parquet View · Ephemeral | 0.042 s bind (103.4 MiB) | 1.37 GiB raw input | 3.210 s (`Q22` 0.184 s) | n/a · 0.136 s fresh |

Query peak RSS on 10M ClickBench was `4.9 GiB` (TreeDB), `2.7 GiB` (DuckDB), `2.1 GiB` (Polars), and `1.3 GiB` (DuckDB Parquet View). Sorted columnar parts with dictionary and bit-packed compression let TreeDB `v0.1.25` finish all 43 warm queries **`2.93×` faster** than persistent DuckDB (`0.563 s` vs. `1.649 s`).

On `main` (`treedb@3fb6fc69`, `treedb-integrations@bc2504bf`), a TreeDB-only rerun on the same host trimmed 1M-row fresh-process Arrow export from the 10M-row table from `0.223 s` to **`0.045 s`** (`4.98×` faster), cut 1M-table fresh-process export from `0.084 s` to **`0.045 s`** (`1.84×` faster), reduced 10M compaction peak RSS from `8.45 GiB` to **`4.34 GiB`** (`-48.6%`, `-4.11 GiB`), and finished all 43 warm queries in `0.547 s` inside `917.8 MiB` `WAL-excl` disk (`-0.66 MiB`, `Q22` `0.0265 s`). The companion post, [Cutting embedded Arrow export 4.98× and compaction peak memory by 48.6%](/blog/cutting-python-arrow-export-5x-and-compaction-rss-in-half), covers those changes in detail.

At `1,000,000` rows (`113.7 MiB` Parquet), SQLite `3.46.1` (`WAL/FULL`) is included for ingest, `VACUUM`, disk, mixed OLTP, and raw `fetchall()` (without PyArrow conversion), and skipped on the 43 ClickBench SQL queries because ClickBench uses date and dialect functions SQLite does not implement:

| Engine & Durability (1M rows) | Load / Compact | Compacted Disk | 43 Warm Queries | 1k OLTP & 1M Extract |
| --- | ---: | ---: | ---: | ---: |
| **TreeDB `v0.1.25`** · Durable WAL | **1.57 s** (2.2 GiB) / 1.33 s (2.9 GiB) | **74.5 MiB** (78.5 total) | **0.158 s** (`Q22` 0.0047 s) | 0.021 s / 0.200 s · 0.084 s fresh |
| DuckDB `2.0.1` · Durable | 2.97 s (1.5 GiB) / no compact | 138.3 MiB | 0.249 s (`Q22` 0.0081 s) | 0.258 s / 0.893 s · 0.019 s fresh |
| SQLite `3.46.1` · WAL/FULL | 12.86 s (538 MiB) / 1.48 s `VACUUM` | 615.6 MiB | Skipped (SQL dialect) | **0.0027 s** / **0.195 s** · 1.105 s `fetchall` |
| Polars `2.2.0` · Ephemeral Parquet | 0.0001 s bind (64.3 MiB) | 113.7 MiB raw input | 0.320 s (`Q22` 0.0143 s) | n/a · **0.018 s** DataFrame |
| DuckDB Parquet View · Ephemeral | 0.017 s bind (87.7 MiB) | 113.7 MiB raw input | 0.432 s (`Q22` 0.0216 s) | n/a · 0.042 s fresh |

Query peak RSS on 1M ClickBench was `1.0 GiB` (TreeDB), `445.8 MiB` (DuckDB), `487.5 MiB` (Polars), and `410.8 MiB` (DuckDB Parquet View).

## Running ClickBench inside a hard `4 GiB` cgroup cap

To test bounded laptop and container environments, all 43 ClickBench queries were re-run for the three primary analytical engines inside a Linux cgroup v2 scope capped at `4 GiB` RAM with `MemorySwapMax=0`. Swap counts report host-wide `/proc/vmstat` deltas; because `MemorySwapMax=0` forbids cgroup swap-out, Polars's 2 swap-in pages at 1M rows reflect background host activity with zero swap-out.

| Dataset & Engine | Runtime Setting | 43 Query Total | `Q22` Latency | Peak Memory |
| --- | --- | ---: | ---: | ---: |
| **10M rows · TreeDB `v0.1.25`** | `GOMEMLIMIT=2800MiB` | **0.530 s** (43/43) | **0.026 s** | 3.5 GiB (0 swap) |
| 10M rows · DuckDB `2.0.1` | Default settings | 1.719 s (43/43) | 0.064 s | 2.1 GiB (0 swap) |
| 10M rows · Polars `2.2.0` | Default settings | 2.445 s (43/43) | 0.116 s | 2.1 GiB (0 swap) |
| **1M rows · TreeDB `v0.1.25`** | Default Go GC | **0.144 s** (43/43) | **0.0047 s** | 1.0 GiB (0 swap) |
| 1M rows · DuckDB `2.0.1` | Default settings | 0.256 s (43/43) | 0.0082 s | 433.2 MiB (0 swap) |
| 1M rows · Polars `2.2.0` | Default settings | 0.351 s (43/43) | 0.0170 s | 495.9 MiB (2 host swap-in) |

Because Go's garbage collector does not read cgroup limits automatically, 10M-row ClickBench queries reach `~4.9 GiB` RSS when unconstrained. Setting `GOMEMLIMIT=2800MiB` caps peak RSS at `3.5 GiB` with zero swap and finishes **`3.24×` faster** than DuckDB. Small latency shifts between uncapped and capped runs (`0.563 s` vs. `0.530 s` for TreeDB; `2.546 s` vs. `2.445 s` for Polars) reflect normal run-to-run warm-cache variance on the host.

## Where other engines lead and tuning limits

- **Zero-ETL scans and ClickBench ingest time:** For one-off queries over existing Parquet or NDJSON files, Polars and DuckDB views skip TreeDB's ingest and compaction step (`13.83 s` + `10.48 s` on 10M ClickBench rows on `v0.1.25`, or `11.72 s` compact on `main`; `7.34 s` + `1.76 s` on 10M Bluesky JSON events on `main`). Among persistent stores, DuckDB loads 10M ClickBench rows faster in total (`9.91 s` with no separate compaction).
- **Query and ingest memory:** DuckDB and Polars use less query RAM on ClickBench across both tiers (`1.3–2.7 GiB` uncapped vs. TreeDB's `4.9 GiB` at 10M; `2.1 GiB` under the `4 GiB` cap with default settings vs. TreeDB's `3.5 GiB`, which requires `GOMEMLIMIT=2800MiB`; and `410.8–487.5 MiB` uncapped vs. `1.0 GiB` at 1M). At 1M rows, SQLite (`87 MiB` JSON load, `85 MiB` JSON query, `538 MiB` ClickBench load) and DuckDB (`1.5 GiB` load) also use less ingest RAM than TreeDB. Parallel 10M Bluesky JSON ingest peaks at `11.0 GiB` RSS in forced-scan mode (`6.9 GiB` with stored counts) vs. DuckDB's `6.5 GiB`.
- **Point lookups, 1M ClickBench writes, and fresh-process ClickBench extraction:** SQLite leads 1,000 random point lookups at 1M rows (`0.0027 s` ClickBench, `0.0026 s` JSONBench vs. TreeDB's `0.021 s`) and edges out TreeDB on 1M ClickBench durable writes (`0.195 s` vs. `0.200 s`). On fresh-process ClickBench extraction, released `v0.1.25` (`0.223 s` at 10M, `0.084 s` at 1M) trails all three non-SQLite comparators (persistent DuckDB `0.073 s` / `0.019 s`, Polars `0.026 s` / `0.018 s`, DuckDB Parquet View `0.136 s` / `0.042 s`). On `main`, TreeDB (`0.045 s` at both scales) overtakes persistent DuckDB and DuckDB Parquet View at 10M while Polars (`0.026 s` / `0.018 s`), persistent DuckDB at 1M (`0.019 s`), and DuckDB Parquet View at 1M (`0.042 s`) remain faster.
- **Declared JSON paths and Go-native reference:** TreeDB's JSONBench speed depends on declaring queried paths as typed columns (undeclared paths reconstruct retained JSON). A separate Go-native ClickBench reference binary (`cmd/clickbench_treedb`, writable reopen, explicitly configured with a `512 MiB` column-block cache cap vs. the `1.5 GiB` default on 64-bit, `GOMEMLIMIT=8GiB`) finished 10M ClickBench in `0.800 s` (`Q22` `0.157 s`) and 1M in `0.154 s`; the smaller `512 MiB` cache evicted decoded dictionary blocks between queries, driving the slower `Q22` time.

## Reproducing the suite

All pinned reports and raw JSON artifacts live in `tree-db/treedb-bench` (`5cfee9f2` archives the `v0.1.25` ClickBench outputs executed by `e8e5d92d`; `15da8b3f` holds JSONBench Bluesky and the post-`v0.1.25` ClickBench `main` reruns). Use separate harness checkouts and Python environments for the unreleased `main` binding versus the released `v0.1.25` wheel. In the commands below, `--stages` selects load (`1`), compact (`2`), analytical queries (`3a`), Arrow extract (`3b`), OLTP (`4b`), and Go control (`4c`), and `treedb:agg_meta` enables stored aggregate counts:

```sh
git clone https://github.com/tree-db/treedb-bench.git

# A. Unreleased main runs (use a Python env built from treedb@3fb6fc69 + treedb-integrations@bc2504bf):
git -C treedb-bench checkout 15da8b3f
python -E -s treedb-bench/benchmarks/python_embedded/jsonbench_runner.py \
  --tier jb-10m --source-gz-dir /path/to/bluesky_gz --data-dir /path/to/data \
  --engines treedb,treedb:agg_meta,duckdb,duckdb:json_view,polars \
  --stages 1,2,3a,3b --queries all --tries 3 --out ./out/jb-10m

# TreeDB-only post-v0.1.25 ClickBench rerun (same unreleased main Python env):
python -E -s treedb-bench/benchmarks/python_embedded/runner.py \
  --tier cb-10m --engines treedb --stages 1,2,3a,3b \
  --queries all --tries 3 --drop-caches auto \
  --parquet /path/to/hits_cb-10m.parquet --out ./out/cb-10m-main

# B. Released v0.1.25 4-engine ClickBench baseline (use a Python env with the v0.1.25 wheel):
git -C treedb-bench checkout e8e5d92d
go -C treedb-bench build -trimpath -o ../clickbench_treedb ./cmd/clickbench_treedb
python -E -s treedb-bench/benchmarks/python_embedded/runner.py \
  --tier cb-10m --engines duckdb,duckdb:parquet_view,polars,treedb \
  --stages 1,2,3a,3b,4b,4c --queries all --tries 3 --drop-caches auto \
  --parquet /path/to/hits_cb-10m.parquet --go-control-binary ./clickbench_treedb \
  --out ./out/cb-10m-v0125

# Hard 4 GiB cgroup v2 cap (MemorySwapMax=0) reusing the released v0.1.25 baseline store:
mkdir -p ./out/cb-10m-mem4g && ln -sfn "$(pwd)/out/cb-10m-v0125/work" ./out/cb-10m-mem4g/work
GOMEMLIMIT=2800MiB python -E -s treedb-bench/benchmarks/python_embedded/runner.py \
  --tier cb-10m --engines duckdb,polars,treedb --stages 3a \
  --queries all --tries 3 --drop-caches auto \
  --memory-limit-gb 4 --require-memory-limit \
  --parquet /path/to/hits_cb-10m.parquet --out ./out/cb-10m-mem4g
```

For the architecture behind `import treedb`, see [Embedding a pure-Go database inside Rust and Python with zero server](/blog/embedding-treedb-in-rust-and-python-via-go-c-shared). For the engineering fixes behind the `main` ClickBench rerun, see [Cutting embedded Arrow export 4.98× and compaction peak memory by 48.6%](/blog/cutting-python-arrow-export-5x-and-compaction-rss-in-half).
