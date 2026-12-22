import { goAdd } from "../data/go.mjs";

const source = "https://github.com/snissn/gomap/tree/5e53002e2524be63d3ab52de3ec3e25683503140";
export const engineLinks = {
  source,
  architecture: source + "/TreeDB/docs/spec/architecture.md",
  gateway: source + "/TreeDB/mongo_gateway/COMPATIBILITY.md",
  native: source + "/cmd/treedb-native-server",
  collections: source + "/TreeDB/docs/guides/collections-quickstart.md",
  hybrid: source + "/TreeDB/docs/guides/hybrid-search.md",
};

export const examples = [
  { id: "eng-go", label: "Embedded Go", code: goAdd },
  {
    id: "eng-mongo", label: "1. Mongo Adapter",
    code: `GOWORK=off go run ./TreeDB/mongo_gateway/server.go \\
  -dir ./data-mongo -profile command_wal_durable \\
  -addr 127.0.0.1:27130 -document-format bson`,
  },
  {
    id: "eng-native", label: "2. Native Client",
    code: `GOWORK=off go run ./cmd/treedb-native-server \\
  -dir ./data-native -profile command_wal_durable \\
  -addr 127.0.0.1:17130`,
  },
  {
    id: "eng-rust", label: "Embedded Rust",
    code: `use treedb_embedded::{Database, SqlParam};

fn main() -> treedb_embedded::Result<()> {
    let db = Database::open("./my_data")?;
    db.set(b"hello", b"treedb")?;
    db.execute("CREATE TABLE notes (_id TEXT PRIMARY KEY, body TEXT NOT NULL) ENGINE = row;", &[])?;
    db.execute("INSERT INTO notes VALUES ($1, $2)", &[SqlParam::String("n1".into()), SqlParam::String("hello".into())])?;
    db.close()?;
    Ok(())
}`,
  },
  {
    id: "eng-python", label: "Embedded Python",
    code: `import treedb

with treedb.open("./my_data", profile="command_wal_durable", sizing="embedded") as db:
    db.set(b"hello", b"world")
    col = db.create_collection('{"name":"events"}')
    col.ingest_files(["data/*.parquet"], format="auto")
    db.execute("CREATE TABLE notes (_id TEXT PRIMARY KEY, body TEXT NOT NULL) ENGINE = row;")
    print(db.execute("SELECT COUNT(*) FROM notes").fetchall())`,
  },
];
