# treedb-site (`treedb.dev` and `treedb.ai`)

[TreeDB.dev](https://treedb.dev/) is the database engine site. It covers documents, search and analytics, with guides for embedding TreeDB in Go and running a server.

[TreeDB.ai](https://treedb.ai/) is the MCP server site. It covers repository search, memory and tools for coding agents with `treedb-repo-mcp` and `@snissn/pi-treedb`.

Explore [Sunrise Mix and database templates](https://treedb.dev/palette) or [Cyber Neon for agents](https://treedb.ai/palette). [`BRAND_GUIDE.md`](./BRAND_GUIDE.md) covers typography, layout and [headlines](./BRAND_GUIDE.md#headlines-and-section-titles).

## Architecture

Deployed as a single **Cloudflare Worker with Static Assets** (`wrangler.jsonc`):

| Host / Route | Behavior |
| --- | --- |
| `https://treedb.dev/` | Database engine, browser demo, Go download and server setup |
| `https://treedb.ai/` | TreeDB for Agents, a worked Pylint case and MCP installation |
| `/docs`, `/use-cases` and `/benchmarks` | Separate guides, examples and measurements for the product on each host |
| `/index.md`, `/docs.md`, `/use-cases.md` and `/benchmarks.md` | Each host’s own Markdown, also served for `Accept: text/markdown` on the matching HTML route |
| `/llms.txt` and `/llms-full.txt` | Product-specific short and full references |
| `https://treedb.ai/install.sh` | SHA-256-verified POSIX installer for the MCP binary. `/install` on either host redirects here. `treedb.dev/install.sh` keeps serving the same bytes for existing scripts. |
| `https://treedb.dev/*?go-get=1` | Reserved Go discovery metadata. Browser visitors reach the [published API](https://pkg.go.dev/github.com/snissn/gomap@v0.6.1/TreeDB). The examples import `github.com/snissn/gomap/TreeDB` until [the standalone release](https://github.com/snissn/gomap/issues/5972). |
| `https://treedb.dev/agents` | Redirect to `https://treedb.ai/mcp`, which serves the agent homepage with a canonical link to `https://treedb.ai/` |
| `https://treedb.ai/agents.md` | Alias for the MCP guide. `treedb.dev/agents.md` redirects here. |
| Database-only paths on `treedb.ai` | Redirect to the same path on `treedb.dev`. Unknown paths return the MCP site's own 404. |
| `/robots.txt` and `/sitemap.xml` on each apex domain | Advertise that host’s canonical pages only. Cloudflare manages crawler policy. |
| `https://www.treedb.ai/*` | Redirect to the apex `treedb.ai`, preserving the path and query |
| `https://treedb.cloud/*` | `301` redirect to `https://treedb.dev/` |
| `https://www.treedb.dev/*` | `301` redirect to `https://treedb.dev/*` |

## Development

```sh
npm install
npm run types      # Generate worker-configuration.d.ts from wrangler.jsonc
npm run typecheck  # Strict TypeScript validation
npm test           # Build dist/, check POSIX install.sh syntax, and test Worker routes
npm run dev        # Local Cloudflare workerd preview
npm run dev:ai     # Local MCP site at http://127.0.0.1:8789/
```

## Deploy

Production deploys to `treedb.dev` and `treedb.ai` **automatically** on every push/merge to `main` via **Cloudflare Workers Builds** (Git Integration — typically live within ~40 seconds of push).

For local pre-flight checks or manual deploys:

```sh
npm run deploy:dry-run
npm run deploy
```

### Static rendering

Astro builds both sites and their public assets in `dist/`. Database pages use
[Site](src/layouts/Site.astro) and MCP pages use [AgentSite](src/agents/AgentSite.astro).
Each palette editor has dedicated controls. [markdown.mjs](scripts/markdown.mjs)
produces the Markdown pages and separate LLM guides.
The postbuild writes machine documents and themed favicons without replacing
existing files. The Cloudflare Worker remains the only request handler.

The Astro checker uses a pinned language server because the newer WASM converter returns undefined exports on the local Node runtime. Recheck this pin with the next tooling update.

### Refresh the document benchmarks

After the three HTML reports land in `snissn/gomap`, run the offline importer
from this checkout with Chromium installed. Supply the full SHA of the commit
that **publishes** the files. The importer reads the **measured** revision
from the HTML and checks it against the three titles. It verifies the hashes in
`deep_bench_refresh_YYYY-MM-DD.md` and checks both timing windows, journal counters and batch
p95 in `deep_bench_inserts_YYYY-MM-DD.csv` from that same commit. The date comes
from the durable report’s UTC generation time. When the note links a file named
`deep_bench_durable_repeats_YYYY-MM-DD.csv`, the importer takes only the six
two-index repeats from the measured revision. These never replace the full sweep.

```sh
node scripts/import-deep-reports.mjs ../gomap "$REPORT_COMMIT"
```

Commit the generated `src/data/deep-reports.json` and `public/treedb-deep-reports.zip`
together. Review the date, hardware notes, summary and CSV links, and sample assertions
against the new run. The normal build uses checked-in data and needs no access to GitHub.

### Product routes and old bookmarks

[The Worker](src/index.ts) maps the public routes on `treedb.ai` to the internal
`agent-home`, `agent-docs`, `agent-use-cases` and `agent-benchmarks` documents.
Keep the backing paths private and use the public routes in links. For a new
page, update the host map, sitemap, Markdown alternate, reader guide and
[link checks](test/product-links.test.mjs). Reserve the Worker bypass list in
`wrangler.jsonc` for individual assets shared by both sites. Database preview
images belong in `DATABASE_PREVIEWS` in the Worker.
`npm run test:browser` uses
[the Worker preview](scripts/worker-preview.mjs) to exercise both hostnames.

The intermediate `treedb.ai/mcp` address prevents a loop for clients that
cached the former `treedb.ai/` redirect to `treedb.dev/agents`. The Worker
cannot see URL fragments. On database pages [app.js](public/app.js) forwards
only the [moved MCP sections](src/data/bookmarks.ts), retaining the section or
command tab and adding `from-treedb-dev=1` to guard against an old cached redirect.
Each affected page includes a normal link to the new guide for readers with
scripts disabled. Keep database anchors on `treedb.dev`.

The MCP site starts in Cyber Neon dark. The sun and moon save an explicit
choice in `treedb-theme` on that origin. When storage is blocked the switch
works until reload. Public pages use published theme values. Studio drafts
stay in the editor.

### Palette Studio

The [TreeDB.ai studio](https://treedb.ai/palette) starts in Cyber Neon dark.
Use the sun or moon to switch modes. Each preset keeps separate dark and light drafts in this
browser. Reset and Undo affect only the current draft. Expand the contrast reading to see
the text colors, including the darker ink used with bright fills. Compare shows the same
example in Sunrise Mix and the draft. Copy CSS exports the current values. Edits leave both
homepages and the database palette unchanged.

Choose **Components** to try the button colors, focus indicator, field and alert.
**Type** compares the same sample in three font pairings. The TreeDB.ai default uses
Space Grotesk headings, Source Sans Pro body text and IBM Plex Mono code. The other
options use Source Sans Pro or system sans with system monospace. Copy CSS includes
the font stacks and fallbacks. A CSS export contains no font files.

The Latin WOFF2 files come from [Fontsource](https://fontsource.org/). The bundled
[SIL Open Font License 1.1 and credits](public/agent-palette/font-licenses.txt)
list the source package versions. The browser loads these files from treedb.ai.
TreeDB.dev keeps its original Source Sans Pro files.

Run `npm run dev:ai` and open [the local studio](http://127.0.0.1:8789/palette).
Run `npm run build` and refresh after source edits. The Worker serves both spellings of the
studio on each domain. Only treedb.ai serves the files under `/agent-palette/`.

### Database palette

Open `/palette` and choose **Components** to see the same Astro components used by the site. Switch themes, change a swatch and inspect the templates, including the keyboard-operated workbenches and tables. `/pallette` remains a byte-identical alias.

Public variants are listed in `src/design/catalog.ts`. Use the typed components in `src/components`, patterns in `src/patterns`, and a template from `src/layouts/Page.astro`. Add a real example in `src/studio/Catalog.astro` whenever a new variant is needed. Table captions, column alignment and row groups are content in `src/data/table.ts`. The catalog test compares all rendered variant IDs with the registry.

### Link previews

TreeDB.ai uses its own 1200 × 630 image for social links. To refresh it from the
homepage heading, wordmark and tree illustration, install Chromium and run
`npm run build && node scripts/render-agent-preview.mjs && npm run build`.
Commit `public/agent-home/share.png` with the change. Both social tags use the
first 12 digits of its SHA-256 in the URL. The original `/og-agents.png` remains
available on both domains for old links.

[Palette Studio](https://treedb.dev/palette#share-previews) renders the original collection from [share.mjs](src/data/share.mjs). The image description and the visible card share the same headline. Keep the lines short enough for a phone thumbnail. After changing the template, fonts, palette or wording, run `npm run previews` with Chromium installed and commit the resulting `public/og-*.png` files. Ordinary builds only read the images to version each URL.

### Adding a pattern

Lead headings with a useful answer or a concrete task. Avoid questions unless the wording itself is essential. Follow the [headline guidance](./BRAND_GUIDE.md#headlines-and-section-titles) for both websites and their Markdown and LLM guides.

1. Start with a page template and pass content through slots or typed props. Keep markup in routes and shared content to headings, links, lists and prose.
2. For a new pattern, register the variants in `src/design/catalog.ts`, render their `sample()` identifiers in the shared implementation and place styles in `src/design`. Use the existing theme tokens. Render each variant in Studio with the same implementation and representative data.
3. Run `npm test` and `npm run typecheck`. Install Chromium once with `npx playwright-core install chromium`, then run `npm run test:browser` against the generated files. The browser suite covers both themes, phone and desktop widths, navigation, benchmark fragments, copying, and live palette edits.

### Benchmark evidence

Edit the measured records in `src/data/` for agent results, ClickHouse queries,
SearchBench and the 43 ClickBench rows. HTML and Markdown read these records.
The historical scorecards in `src/content/*-tables.ts` use the shared DataTable.
Keep the published suite fragments and methodology next to their results.

### Blog and Object-Storage Search

- **Engineering blog (`/blog`):** Markdown posts and frontmatter schema live under `src/blog/` (see [`src/blog/README.md`](src/blog/README.md)). `scripts/blog/build-index.mjs` compiles `src/data/blog-index.json` and `public/blog/index.json`; `scripts/blog/export-treedb-jsonl.mjs` exports deterministic `documents.jsonl` and `search.config.json` for `atlascore` / Object-Storage Search indexing.
- **Live `Cmd+K` / `/` Object-Storage Search (`treedb.dev`):** `scripts/search/build-corpus.mjs` builds the site search corpus; `scripts/search/publish_r2.py` and `scripts/search/gc_r2.py` publish immutable content-hashed snapshots and run mark-and-sweep GC against the R2 bucket `treedb-site-snapshots-prod` (served at `/search/v1/manifest.json`). Automation lives in [`.github/workflows/build-search-index.yml`](.github/workflows/build-search-index.yml).
- **Standalone engine and sibling apps:** The reusable Go/WebAssembly Object-Storage Search engine is published as [`github.com/tree-db/objsearch@v0.1.0`](https://github.com/tree-db/objsearch) and powers sibling wrappers including [`math.treedb.dev`](https://math.treedb.dev), [`pequalnp.treedb.dev`](https://pequalnp.treedb.dev), and [`law.treedb.dev`](https://law.treedb.dev).
