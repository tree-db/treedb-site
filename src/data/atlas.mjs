// Historical Dec 12 measurement revision (atlasRevision) and current
// objsearch-backed deployment revision (atlasDeployRevision) for /release/v1/manifest.json.
// Keep the live query unpinned so visitors can search the latest index.
// Exported symbol names stay compatible across existing imports; user-facing copy
// uses "Object-Storage Search" and reserves "Atlas" for MongoDB Atlas comparisons.
export const atlas = "https://math.treedb.dev/";
export const atlasSearch = atlas + "?q=quantum+group";
export const atlasRevision = "e2995f79f89b2fc6bd90ecad63a42e6d5793904b";
export const atlasDeployRevision = "ebbda719669ab7de54c3e037cf2ff339ac30bbe1";
const repository = "https://github.com/tree-db/frontier-math";
const source = repository + "/blob/" + atlasDeployRevision;
export const atlasExtending = source + "/docs/EXTENDING.md";
export const atlasSources = {
  measurement: repository + "/tree/" + atlasRevision,
  checkout: repository + "/tree/" + atlasDeployRevision,
  index: source + "/.github/workflows/build-index.yml",
  build: source + "/.github/workflows/deploy-web.yml",
  reader: source + "/tools/treedb-wasm/main_js.go",
  worker: source + "/web/worker.js",
  manifest: atlas + "release/v1/manifest.json",
};

// Chrome, Dec 12 2026. Sum of response byte ranges on /release/segments/
// after loading the query URL in a new context and reloading it once.
// 5,144,712 segment bytes. For each inclusive Content-Range, count
// floor(end / 131072) - floor(start / 131072) + 1 blocks.
export const atlasResult = "2,476 results for “quantum group”";
export const atlasRequests = "Object-Storage Search combined adjacent blocks, fetching 40 blocks in 22 HTTP requests.";
export const atlasDataSize = "721.6 MiB";
export const atlasReads = [
  { label: "Open", code: "843.5 KiB", detail: "TreeDB opens a compressed metadata archive for 4.1 million entries." },
  { label: "Search", code: "4.9 MiB", detail: `The browser fetched 40 blocks from ${atlasDataSize} of remote data.` },
  { label: "Repeat", code: "0 B", detail: "On reload, the browser read every requested block from its cache." },
];

export const atlasPipeline = [
  { label: "Index", code: "Corpus → TreeDB", href: atlasSources.index, detail: "A native Go program validates records against search.config.json (objsearch) and writes a manifest, compressed metadata and immutable content-addressed data files." },
  { label: "Build", code: "Go → treedb.wasm", href: atlasSources.reader, detail: "Go compiles the search code and TreeDB/readonly into a WebAssembly module. The index ships separately." },
  { label: "Run", code: "Web Worker → HTTP Range", href: atlasSources.worker, detail: "A browser worker loads the module with Go’s wasm_exec.js, runs the query and caches 128 KiB blocks in the origin private file system (OPFS)." },
];

export const atlasBuild = String.raw`cd tools
mkdir -p ../web/wasm
GOOS=js GOARCH=wasm go build \
  -trimpath -ldflags="-s -w" \
  -o ../web/wasm/treedb.wasm \
  ./treedb-wasm
runtime="$(go env GOROOT)/lib/wasm"
cp "$runtime/wasm_exec.js" \
  ../web/wasm/`;

// Follow the content-addressed object_key layout. Index files change daily.
export const atlasBlockBytes = 128 * 1024;
export const atlasRange = `0-${atlasBlockBytes - 1}`;
export const atlasBlockCommand = String.raw`base=${atlas.slice(0, -1)}
file=$(curl -fsS "$base/release/v1/manifest.json" |
  jq -er '.remote_segments[0].object_key') &&
curl -fsS --range ${atlasRange} \
  --max-filesize ${atlasBlockBytes} \
  -D - -o /dev/null "$base/release/v1/$file"`;
