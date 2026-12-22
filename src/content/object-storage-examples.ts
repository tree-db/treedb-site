export { cliInstall as packInstall } from "../data/setup.ts";

export const publicPacks = [
  {
    id: "obj-gh-release", buttonId: "tab-obj-gh-release", label: "HTTP standards",
    code: 'treedb-repo-mcp query \\\n  --remote-range --top-k 1 \\\n  --pack tree-db/treedb-repo-mcp@treedb-pack-ietf-rfcs \\\n  "If-Range"',
    result: "RFC 9110, section 13.1.5 (If-Range)",
    href: "https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.5",
  },
  {
    id: "obj-papers", label: "Research papers",
    code: 'treedb-repo-mcp query \\\n  --remote-range --top-k 1 \\\n  --pack tree-db/treedb-repo-mcp@treedb-pack-arxiv-classics \\\n  "scaled dot-product attention"',
    result: "Attention Is All You Need, page 4, section 3.2.1",
    href: "https://arxiv.org/pdf/1706.03762#page=4",
  },
];

export const templates = [
  {
    id: "obj-bucket", buttonId: "tab-obj-bucket", label: "Code",
    code: "treedb-repo-mcp mcp --remote-range \\\n  --pack https://example.org/code-pack/",
  },
  {
    id: "obj-docs", label: "Documents",
    code: "treedb-repo-mcp mcp --remote-range \\\n  --pack https://example.org/docs-pack/ \\\n  --profile=docs",
  },
  {
    id: "obj-gh-actions", buttonId: "tab-obj-gh-actions", label: "GitHub Actions",
    code: `- name: Publish a TreeDB pack
  uses: tree-db/treedb-repo-mcp@v0.19.0
  with:
    release-tag: treedb-index-latest
    publish-remote-range: "true"`,
  },
];

export const objectStorageUseCases = [
  {
    label: "Documentation sites",
    code: "No hosted search bill",
    detail: "Publish one immutable snapshot alongside static docs on R2, S3 or GitHub Releases. Visitors fetch only the blocks matching their query.",
  },
  {
    label: "Static websites & blogs",
    code: "Live on treedb.dev",
    detail: "Press Cmd+K (or /) anywhere on this site to search pages, docs and blog posts directly from /search/v1/* on Cloudflare R2.",
  },
  {
    label: "Public corpora",
    code: "Research & legal indexes",
    detail: "Power large read-only collections including math.treedb.dev, pequalnp.treedb.dev and law.treedb.dev with byte-range caching.",
  },
  {
    label: "Codebases",
    code: "Local or remote snapshots",
    detail: "Connect coding agents and CLI queries to repository packs with treedb-repo-mcp --remote-range without cloning the full index.",
  },
];

export const objsearchLoop = `# Frontier Math example (run from a frontier-math checkout)
# 1. Corpus → validate schema & documents (objsearch)
cd tools && go test -race -v ./internal/objsearch/...

# 2. TreeDB Snapshot → generate resolved source manifest (../repos.json)
#    using the frontier-math pipeline, then build immutable segments
go run ./treedb-index build \\
  --config ../web/search.config.json \\
  --sources-json ../repos.json \\
  --out ../release/v1

# 3. R2 / S3 / GitHub Releases → compile the WASM reader, then stage
#    ../web/ browser assets alongside ../release/v1/ (at /release/v1/) before serving
mkdir -p ../web/wasm
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" \\
  -o ../web/wasm/treedb.wasm ./treedb-wasm
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" ../web/wasm/`;

export const mirrorExample = `func mirrorCities(ctx context.Context, client *http.Client,
	region, directoryBucket, archiveBucket string,
) (objstore.MirrorStats, error) {
	key := os.Getenv("AWS_ACCESS_KEY_ID")
	secret := os.Getenv("AWS_SECRET_ACCESS_KEY")
	token := os.Getenv("AWS_SESSION_TOKEN")

	src, err := objstore.NewS3ExpressBackend(objstore.S3ExpressConfig{
		Bucket:          directoryBucket,
		SessionMode:     "ReadOnly",
		Region:          region,
		AccessKeyID:     key,
		SecretAccessKey: secret,
		SessionToken:    token,
	}, client, nil)
	if err != nil {
		return objstore.MirrorStats{}, err
	}

	archiveURL := "https://" + archiveBucket + ".s3." + region + ".amazonaws.com"
	dst, err := objstore.NewS3SigV4Backend(archiveURL, objstore.SigV4Config{
		Region:          region,
		Service:         "s3",
		AccessKeyID:     key,
		SecretAccessKey: secret,
		SessionToken:    token,
	}, client, nil)
	if err != nil {
		return objstore.MirrorStats{}, err
	}

	_, stats, err := objstore.MirrorSnapshot(ctx, src, dst, "cities",
		objstore.MirrorOptions{VerifyDestination: true})
	return stats, err
}`;

export const parquetExample = `func indexLogs(ctx context.Context, backend objstore.Backend) (*objstore.SplitSetManifest, error) {
	return objstore.BuildSplitSetFromParquet(ctx, backend, "otel_logs",
		[]string{"data/*.parquet"}, objstore.ParquetSplitBuildOptions{
			NumSplits: 64,
			WithinSplitSortKeys: []objstore.ParquetSplitSortKey{
				{Column: "Timestamp", BucketDiv: 60e9},
				{Column: "ServiceName"},
				{Column: "Timestamp"},
			},
			TimestampColumn:    "Timestamp",
			TimestampBucketDiv: 60e9,
			PartitionColumn:    "ServiceName",
			TextIndexColumn:    "Body",
			ColdColumns:        []string{"LogAttributes", "ResourceAttributes"},
		})
}`;
