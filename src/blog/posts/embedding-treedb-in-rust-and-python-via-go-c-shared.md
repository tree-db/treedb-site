---
title: "Embedding a Pure-Go Database Inside Rust and Python With Zero Server"
slug: embedding-treedb-in-rust-and-python-via-go-c-shared
date: "2026-12-26T12:00:00Z"
author: "TreeDB Engineering"
summary: "How TreeDB stays 100% pure Go (CGO_ENABLED=0) while exposing DuckDB-style in-process Rust and Python bindings with zero-copy Arrow PyCapsule handoff, lossless JSON shredding, and explicit runtime safety boundaries."
tags: [embedded, python, rust, bindings, arrow, architecture]
canonical: "https://treedb.dev/blog/embedding-treedb-in-rust-and-python-via-go-c-shared"
---

Python and Rust applications that query local Parquet or NDJSON files usually choose between two compromises. Ephemeral file scanners such as Polars and DuckDB file views run quickly over existing files, yet they do not persist transactional row updates. Single-file embedded databases such as SQLite and persistent DuckDB keep state on disk, yet they trade away columnar compression, JSON analytics speed, or durable single-row insert latency.

TreeDB stays 100% pure Go (`CGO_ENABLED=0`) in its core repository, [`tree-db/treedb`](https://github.com/tree-db/treedb). Instead of introducing CGO into the core module or rewriting the engine in C or Rust, the non-Go embedded stack lives in [`tree-db/treedb-integrations`](https://github.com/tree-db/treedb-integrations) and embeds the Go engine directly inside your Rust or Python process with no daemon, no socket hop, and one local data directory.

## Three layers behind `import treedb`

The embedded stack keeps each language boundary thin, explicit, and independently testable:

```text
  Python app:  import treedb            (treedb-embedded via PyO3 + maturin)
                    |
  Rust crate:  treedb_embedded          (safe RAII wrapper over treedb-sys)
                    |
  C ABI:       libtreedb.{so,dylib}     (Go 1.26 -buildmode=c-shared, TDB_CABI_V1)
                    |
  Go engine:   treedb.dev               (pure Go KV, collections, SQL, Arrow stream)
```

1. **`cabi/` (`TDB_CABI_V1`):** A Go 1.26 `-buildmode=c-shared` library exporting opaque `uint64_t` handles backed by `runtime/cgo.Handle`. Raw Go pointers never cross the C boundary. Every exported function returning `treedb_status_t` wraps execution in `defer recover()`, turning any unexpected Go panic into `TREEDB_ERR_PANIC` with an error message instead of unwinding into C, Rust, or Python.
2. **`rust/` (`treedb-sys` + `treedb-embedded`):** A safe RAII Rust crate over the generated `libtreedb.h` header. Caller slices are borrowed only for the duration of the call; callee-allocated byte buffers and JSON strings are always released via `treedb_free_bytes` or `treedb_free_string`. Present zero-byte values return `TREEDB_OK` with a null pointer and length `0`, while missing keys return `TREEDB_ERR_NOT_FOUND`, so callers branch on status codes rather than pointer nullness.
3. **`python/treedb/` (`treedb-embedded`, `import treedb`):** DuckDB-style Python bindings compiled with `PyO3` and `maturin` (`requires-python = ">=3.9"`, zero runtime Python dependencies). The distribution name `treedb-embedded` stays distinct from the networked `treedb-client` SDK, which connects over HTTP or TreeDB's binary `TDB1` TCP protocol to a running server.

Close calls (`treedb_db_close`, `treedb_batch_close`, `treedb_iter_close`, `treedb_snapshot_close`, and `treedb_collection_close`) are idempotent on already-closed handles. A `Database` handle is safe for concurrent calls from multiple OS threads, while `Batch` and `Iterator` handles are single-owner.

## Quickstart in Rust and Python

Both languages share the same local-directory API surface: key-value reads and writes, atomic batches, iterators, snapshots, collections with Parquet and NDJSON bulk ingest, and embedded SQL. (Prebuilt wheels and crates target the pre-alpha `v0.1.x` line via `treedb-embedded`.)

```rust
// Cargo dependency: treedb-embedded (from tree-db/treedb-integrations/rust/treedb)
use treedb_embedded::{engine_version, Database, SqlParam};

fn main() -> treedb_embedded::Result<()> {
    let db = Database::open("./my_data")?;
    println!("TreeDB engine: {}", engine_version());

    db.set(b"hello", b"treedb")?;
    println!("KV get(hello) = {:?}", db.get(b"hello")?);

    db.execute(
        "CREATE TABLE notes (_id TEXT PRIMARY KEY, body TEXT NOT NULL) ENGINE = row;",
        &[],
    )?;
    db.execute(
        "INSERT INTO notes (_id, body) VALUES ($1, $2)",
        &[SqlParam::String("n1".into()), SqlParam::String("Embedded Rust works".into())],
    )?;
    let res = db.query("SELECT _id, body FROM notes", &[])?;
    println!("SQL rows = {:?}", res.rows);

    db.close()?;
    Ok(())
}
```

In Python, `treedb.open(...)` acts as a context manager accepting a durability profile (`command_wal_durable` for crash-durable WAL writes) and a `sizing` preset:

- **`sizing="embedded"` (default):** General-purpose embedded KV, document collections, and row-oriented SQL with bounded copy-on-write memtable limits.
- **`sizing="semantic"`:** Tuned for semantic document and vector-search workloads.
- **`sizing="columnar"`:** Required for `ENGINE = column` typed columnar storage, global sort-merge compaction, asset garbage collection, and read-only SQL analytics.

```python
# Build/install from tree-db/treedb-integrations/python/treedb (maturin)
import treedb

with treedb.open(
    "./my_data",
    profile="command_wal_durable",
    sizing="embedded",
) as db:
    db.set(b"hello", b"world")
    assert db.get(b"hello") == b"world"

    col = db.create_collection('{"name":"events"}')
    # Optional bulk ingest from existing Parquet or JSONL files:
    # col.ingest_files(["data/*.parquet"], format="auto")

    db.execute("CREATE TABLE notes (_id TEXT PRIMARY KEY, body TEXT NOT NULL) ENGINE = row;")
    db.execute("INSERT INTO notes (_id, body) VALUES ($1, $2)", ["n1", "hello sql"])
    print(db.execute("SELECT _id, body FROM notes").fetchall())
```

## Streaming analytics into Python via the Arrow PyCapsule Interface

Returning large analytical results row-by-row as Python tuples spends most of its time allocating Python objects. `execute_arrow()` avoids row-by-row conversion by returning an `ArrowStream` object implementing the Arrow PyCapsule Interface (`__arrow_c_stream__`) for direct zero-copy handoff into `pyarrow.table(stream)` or `pyarrow.RecordBatchReader.from_stream(stream)`.

Underneath, `execute_arrow()` (in `python/treedb/src/lib.rs`) calls `treedb_sql_query_arrow_stream` (backed by Go's `sql.QueryColumnBatchesWithOptions` when a query is eligible for direct column streaming). If the C ABI returns `TREEDB_ERR_UNSUPPORTED` (with zero batches emitted), `execute_arrow()` falls back cleanly in Rust to `treedb_sql_query_columns`. The Go producer copies emitted column batches into C-owned Arrow buffers so Go's garbage collector never moves memory Python is reading, and `arrow_stream_capsule_destructor` invokes the stream's `release` callback to free those buffers immediately when Python drops the reader.

## Storing lossless JSON with typed analytical columns

Semi-structured JSON streams usually force a trade-off between schema flexibility and analytical speed. Inside the JSON schema passed to `db.create_collection(...)`, TreeDB lets you keep both in one directory by configuring `document_format="json"` and `retained_payload="non-column"`:

- Fields not extracted into typed columns are stored in the retained payload so every complete raw JSON document can be reconstructed losslessly without duplicating column values.
- Frequently filtered, grouped, or sorted JSON paths are declared as typed columns and shredded during ingest into compressed columnar parts.
- Analytical queries over those declared paths scan typed columns directly, while queries that need undeclared fields reconstruct the retained JSON document.

In our companion benchmark post on **unreleased `main`** (forced-scan mode with no stored counts, five declared typed paths, sum of 5 warm query medians), lossless TreeDB ran 5 Bluesky Firehose JSON queries on 10M events `247×` faster than persistent DuckDB while using `2.57×` less durable disk excluding the write-ahead log.

## Runtime caveats and platform boundaries

Embedding a Go runtime inside a host process comes with concrete operational rules:

- **Directory storage with exclusive writer lock:** TreeDB persists a directory (`index.db`, write-ahead log, and value log) rather than a single `.duckdb` or `.sqlite` file. Opening a second writer on the same directory returns `TREEDB_ERR_LOCKED`.
- **Not fork-safe:** Once the Go runtime initializes inside a process, `os.fork()` (including Linux Python's default `multiprocessing` start method) is unsupported. Use `multiprocessing.get_context("spawn")`.
- **Read-only analytical reopen (`read_only=True`):** On `sizing="columnar"`, opening a compacted store with `read_only=True` enables read-only collection lookups and SQL queries (`SELECT`, `WITH`, `EXPLAIN`, `SHOW`, `DESCRIBE`, `DESC`, `VALUES`) while rejecting mutations and DDL with `TREEDB_ERR_UNSUPPORTED`. On 64-bit hosts, the columnar block cache defaults to `1.5 GiB` (overridable via `TREEDB_COLUMN_BLOCK_CACHE_MB` and trimmed under `GOMEMLIMIT`). On `sizing="embedded"` and `sizing="semantic"`, `read_only=True` stays KV-only because copy-on-write memtables are skipped on read-only handles.
- **Container memory caps:** Go's garbage collector does not inspect Linux cgroup v2 limits automatically. Under tight memory caps with swap disabled (`MemorySwapMax=0`), set `GOMEMLIMIT` below the cgroup ceiling (for example `GOMEMLIMIT=2800MiB` in a `4 GiB` container).
- **`COPY FROM` file access is off by default:** Enabling SQL `COPY FROM` requires both `allow_copy_from_file=True` and explicit non-empty `copy_from_roots`.
- **Pre-Alpha (`v0.1.x`) and wheel matrix:** On-disk formats and APIs may change between pre-alpha releases; use `treedb collections-export-jsonl` and `treedb collections-import-jsonl` for logical migrations of **collections only** (raw KV keys are not included—use `treedb scan-jsonl` and `treedb import-jsonl` as documented in the [JSONL migration guide](/docs/guides/jsonl-migration)). Prebuilt wheel targets cover `linux-x86_64` (`manylinux_2_28`), `linux-arm64` (`manylinux_2_28`), and `darwin-arm64` (`macos-14`). Windows, musl Linux, and `darwin-x86_64` are deferred.

## Where to go next

- Read the [embedded bindings guide](/docs/guides/embedded-bindings) for full platform details and setup notes.
- Inspect the numbers in [Benchmarking embedded TreeDB in Python across 10M Bluesky JSON events and ClickBench](/blog/benchmarking-embedded-treedb-in-python-jsonbench-and-clickbench).
- Read the optimization write-up in [Cutting embedded Arrow export 4.98× and compaction peak memory by 48.6%](/blog/cutting-python-arrow-export-5x-and-compaction-rss-in-half).
- Browse the interactive tables at [treedb.dev/benchmarks#python-embedded](/benchmarks#python-embedded) or explore the C ABI contract in [`cabi/ABI.md`](https://github.com/tree-db/treedb-integrations/blob/main/cabi/ABI.md).
