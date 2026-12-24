import { goPackage, goPkgUrl, goReference } from "./data/go-package";
import { DOC_SUBPAGE_ROUTES } from "./data/docs-routes";
import blogIndex from "./data/blog-index.json";

const CANONICAL_ORIGIN = "https://treedb.dev";
const AGENT_ORIGIN = "https://treedb.ai";
// Public routes are scoped by hostname. The backing filenames are private
// to the shared asset binding, including for negotiated Markdown requests.
const AGENT_PAGES = new Map([
  ["/", "/agent-home"],
  ["/code-review", "/agent-code-review"],
  ["/docs", "/agent-docs"],
  ["/benchmarks", "/agent-benchmarks"],
  ["/use-cases", "/agent-use-cases"],
]);
const AGENT_ROUTES = new Map([
  ...AGENT_PAGES,
  ["/mcp", "/agent-home"],
  ["/index.md", "/agents.md"],
  ["/code-review.md", "/agent-code-review.md"],
  ["/docs.md", "/agent-docs.md"],
  ["/benchmarks.md", "/agent-benchmarks.md"],
  ["/use-cases.md", "/agent-use-cases.md"],
  ["/llms.txt", "/agents-llms.txt"],
  ["/llms-full.txt", "/agent-llms-full.txt"],
  ["/palette", "/agent-palette"],
  ["/pallette", "/agent-palette"],
]);
const DATABASE_PREVIEWS = new Set([
  "/og-analytics.png", "/og-benchmarks.png", "/og-browser.png", "/og-btree.png", "/og-clickbench.png",
  "/og-distributed.png", "/og-docs.png", "/og-engine.png", "/og-examples.png", "/og-palette.png", "/og-verification.png",
]);
const AGENT_ASSETS = new Set([
  "/fonts/SourceSansPro-Bold.otf", "/fonts/SourceSansPro-It.otf", "/fonts/SourceSansPro-Regular.otf",
  "/fonts/SourceSansPro-Semibold.otf", "/fonts/SIL%20Open%20Font%20License.txt",
  "/agents.md", "/install.sh", "/styles.css", "/app.js",
  "/favicon.svg", "/favicon-dark.svg", "/favicon-light.svg", "/og-agents.png",
  "/treedb-logo-light.svg", "/treedb-logo-dark.svg",
  "/palette-colors.js", "/agent-palette/studio.css", "/agent-palette/studio.js", "/agent-palette/theme.js",
  "/agent-palette/fonts.css", "/agent-palette/font-licenses.txt",
  "/agent-palette/space-grotesk.woff2", "/agent-palette/ibm-plex-mono.woff2",
  "/agent-palette/source-sans-400.woff2", "/agent-palette/source-sans-600.woff2", "/agent-palette/source-sans-700.woff2",
  "/agent-home/site.css", "/agent-home/home.css", "/agent-home/reference.css", "/agent-home/share.png",
]);
const GO_MODULE_NAME = "treedb.dev";
const GO_VCS_REPO = "https://github.com/tree-db/treedb";
// Known published subpackages for human browser redirects to pkg.go.dev.
const PUBLISHED_GO_PATHS = new Set([
  "",
  "/engine/kv", "/engine/db", "/engine/caching", "/engine/mvcc", "/engine/batch", "/engine/iterator", "/engine/page",
  "/collections", "/collections/vectorpartition", "/collections/embedding", "/collections/chunking",
  "/protocol/nativewire", "/protocol/pgwire", "/protocol/mongo_gateway", "/protocol/documentservice",
  "/sql", "/query", "/objstore", "/replication", "/readonly", "/cmd/treedb",
]);
const LEGACY_GO_PATH_ALIASES: Record<string, string> = {
  "/db": "/engine/db",
  "/caching": "/engine/caching",
  "/mvcc": "/engine/mvcc",
  "/batch": "/engine/batch",
  "/iterator": "/engine/iterator",
  "/page": "/engine/page",
  "/pgwire": "/protocol/pgwire",
  "/nativewire": "/protocol/nativewire",
  "/mongo_gateway": "/protocol/mongo_gateway",
  "/documentservice": "/protocol/documentservice",
  "/vectorpartition": "/collections/vectorpartition",
};

const DATABASE_PAGES = {
  "/": "/index.md",
  "/use-cases": "/use-cases.md",
  "/engine": "/engine.md",
  "/object-storage": "/object-storage.md",
  "/distributed": "/distributed.md",
  "/analytics": "/analytics.md",
  "/benchmarks": "/benchmarks.md",
  "/clickbench": "/clickbench.md",
  "/verification": "/verification.md",
  "/docs": "/docs.md",
  ...DOC_SUBPAGE_ROUTES,
  "/pallette": "/pallette.md",
};

const MARKDOWN_ALTERNATES: Record<string, string> = {
  ...DATABASE_PAGES,
  "/agent-home": "/agents.md",
  "/agent-code-review": "/agent-code-review.md",
  "/agent-docs": "/agent-docs.md",
  "/agent-benchmarks": "/agent-benchmarks.md",
  "/agent-use-cases": "/agent-use-cases.md",
  "/palette": DATABASE_PAGES["/pallette"],
};

const SEARCH_V1_PREFIX = "/search/v1/";
const SEARCH_R2_PREFIX = "search/v1/";
const SEARCH_MUTABLE_KEYS = new Set([
  "search/v1/manifest.json",
  "search/v1/previous_snapshot.json",
]);
const SEARCH_IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
const SEARCH_MUTABLE_CACHE_CONTROL = "public, max-age=60, stale-while-revalidate=300";

function formatEtag(etag: string, httpEtag?: string): string {
  if (httpEtag) return httpEtag;
  if (etag.startsWith('"') || etag.startsWith('W/"')) return etag;
  return `"${etag}"`;
}

function stripWeak(tag: string): string {
  return tag.startsWith("W/") ? tag.slice(2) : tag;
}

function ifNoneMatchSatisfied(header: string | null, etag: string): boolean {
  if (!header) return false;
  const target = stripWeak(etag);
  return header.split(",").some((part) => {
    const candidate = part.trim();
    return candidate === "*" || stripWeak(candidate) === target;
  });
}

function ifRangeMatches(header: string | null, etag: string): boolean {
  if (!header) return true;
  const value = header.trim();
  // RFC 9110 §13.1.5: only strong ETag comparison is valid for R2 objects;
  // upload timestamps are not guaranteed to be strong validators.
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    return !etag.startsWith("W/") && value === etag;
  }
  return false;
}

function inferSearchContentType(key: string, metaContentType?: string): string {
  if (metaContentType) return metaContentType;
  if (key.endsWith(".json")) return "application/json; charset=utf-8";
  if (key.endsWith(".wasm")) return "application/wasm";
  return "application/octet-stream";
}

function parseByteRange(header: string, size: number): { offset: number; length: number } | null {
  const trimmed = header.trim();
  if (!trimmed.startsWith("bytes=")) return null;
  const spec = trimmed.slice("bytes=".length).trim();
  // Support single byte range only; reject multi-range or empty specs.
  if (!spec || spec.includes(",")) return null;
  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match) return null;
  const [, startStr, endStr] = match;
  if (startStr === "" && endStr === "") return null;
  if (size <= 0) return null;

  if (startStr === "") {
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    const offset = Math.max(0, size - suffix);
    return { offset, length: size - offset };
  }

  const start = Number.parseInt(startStr, 10);
  if (!Number.isSafeInteger(start) || start < 0 || start >= size) return null;

  if (endStr === "") {
    return { offset: start, length: size - start };
  }

  const end = Number.parseInt(endStr, 10);
  if (!Number.isSafeInteger(end) || end < start) return null;
  const clampedEnd = Math.min(end, size - 1);
  return { offset: start, length: clampedEnd - start + 1 };
}

function searchNotFoundResponse(): Response {
  return new Response("Not Found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
    },
  });
}

function resolveSearchKey(pathname: string): string | null {
  const rawSuffix = pathname.slice(SEARCH_V1_PREFIX.length);
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawSuffix);
  } catch {
    return null;
  }
  if (!decoded || decoded.includes("\0") || decoded.includes("\\") || decoded.startsWith("/") || decoded.includes("//")) {
    return null;
  }
  const segments = decoded.split("/");
  if (segments.some((seg) => !seg || seg === "." || seg === "..")) {
    return null;
  }
  return `${SEARCH_R2_PREFIX}${decoded}`;
}

async function handleSearchSnapshot(request: Request, env: Env, pathname: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: {
        Allow: "GET, HEAD",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "X-Frame-Options": "DENY",
      },
    });
  }

  const bucket = (env as { SEARCH_SNAPSHOTS?: R2Bucket }).SEARCH_SNAPSHOTS;
  if (!bucket) {
    return searchNotFoundResponse();
  }

  const key = resolveSearchKey(pathname);
  if (!key) {
    return searchNotFoundResponse();
  }

  const meta = await bucket.head(key);
  if (!meta) {
    return searchNotFoundResponse();
  }

  const etag = formatEtag(meta.etag, meta.httpEtag);
  const cacheControl = SEARCH_MUTABLE_KEYS.has(key)
    ? SEARCH_MUTABLE_CACHE_CONTROL
    : SEARCH_IMMUTABLE_CACHE_CONTROL;
  const contentType = inferSearchContentType(key, meta.httpMetadata?.contentType);

  const baseHeaders = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": cacheControl,
    "Content-Type": contentType,
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
  });

  if (ifNoneMatchSatisfied(request.headers.get("if-none-match"), etag)) {
    baseHeaders.delete("Content-Type");
    return new Response(null, { status: 304, headers: baseHeaders });
  }

  const rangeHeader = request.headers.get("range");
  const ifRangeHeader = request.headers.get("if-range");
  const applyRange = Boolean(rangeHeader) && ifRangeMatches(ifRangeHeader, etag);

  if (applyRange && rangeHeader) {
    const parsed = parseByteRange(rangeHeader, meta.size);
    if (!parsed) {
      baseHeaders.set("Cache-Control", "no-store");
      baseHeaders.set("Content-Range", `bytes */${meta.size}`);
      baseHeaders.delete("Content-Type");
      return new Response(null, { status: 416, headers: baseHeaders });
    }
    const { offset, length } = parsed;
    baseHeaders.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${meta.size}`);
    baseHeaders.set("Content-Length", String(length));
    if (request.method === "HEAD") {
      return new Response(null, { status: 206, headers: baseHeaders });
    }
    const rangedObj = await bucket.get(key, {
      range: { offset, length },
      onlyIf: { etagMatches: meta.etag },
    });
    if (!rangedObj) {
      return searchNotFoundResponse();
    }
    if (!("body" in rangedObj) || rangedObj.body == null || rangedObj.etag !== meta.etag) {
      return new Response("Precondition Failed", {
        status: 412,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "X-Frame-Options": "DENY",
        },
      });
    }
    return new Response(rangedObj.body, { status: 206, headers: baseHeaders });
  }

  baseHeaders.set("Content-Length", String(meta.size));
  if (request.method === "HEAD") {
    return new Response(null, { status: 200, headers: baseHeaders });
  }
  const obj = await bucket.get(key, { onlyIf: { etagMatches: meta.etag } });
  if (!obj) {
    return searchNotFoundResponse();
  }
  if (!("body" in obj) || obj.body == null || obj.etag !== meta.etag) {
    return new Response("Precondition Failed", {
      status: 412,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "X-Frame-Options": "DENY",
      },
    });
  }
  return new Response(obj.body, { status: 200, headers: baseHeaders });
}

function normalizeRoute(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function wantsMarkdown(request: Request): boolean {
  const accept = (request.headers.get("accept") || "").toLowerCase();
  return accept.includes("text/markdown");
}

function renderGoImportHtml(pathname: string): string {
  const rawPath = pathname.replace(/^\/TreeDB(?=\/|$)/, "").replace(/\/$/, "");
  const path = LEGACY_GO_PATH_ALIASES[rawPath] ?? rawPath;
  const pkgUrl = PUBLISHED_GO_PATHS.has(path) ? goPkgUrl(path) : goReference + "#section-directories";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="go-import" content="${GO_MODULE_NAME} git ${GO_VCS_REPO}">
  <meta name="go-source" content="${GO_MODULE_NAME} ${GO_VCS_REPO} ${GO_VCS_REPO}/tree/main{/dir} ${GO_VCS_REPO}/blob/main{/dir}/{file}#L{line}">
  <meta http-equiv="refresh" content="0; url=${pkgUrl}">
  <title>TreeDB Go package</title>
</head>
<body>
  Read the <a href="${pkgUrl}">${goPackage} API reference</a> or <a href="/docs#engine-quickstart">run the Go example</a>.
</body>
</html>
`;
}

function redirectPermanent(targetUrl: string): Response {
  return new Response(null, {
    status: 301,
    headers: {
      Location: targetUrl,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function withSecurityHeaders(response: Response, pathname: string, varyAccept = false): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  if (varyAccept) {
    headers.set("Vary", "Accept");
  }

  if (["/install.sh", "/llms.txt", "/agents-llms.txt", "/llms-full.txt", "/agent-llms-full.txt"].includes(pathname)) {
    headers.set("Content-Type", "text/plain; charset=utf-8");
    headers.set("Cache-Control", "public, max-age=300");
  } else if (pathname.endsWith(".md")) {
    headers.set("Content-Type", "text/markdown; charset=utf-8");
    headers.set("Cache-Control", "public, max-age=300");
  }

  // A change to the engine or its glue always gets a fresh versioned path.
  let encodeBody: "manual" | undefined;
  if (response.ok && /^\/demo\/[0-9a-f]{7,40}(?:-br)?\/(?:worker\.js|opfs\.js|wasm_exec\.js|treedb\.wasm\.(?:gz|br))$/.test(pathname)) {
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    if (pathname.endsWith("/treedb.wasm.br")) {
      headers.set("Content-Type", "application/wasm");
      headers.set("Content-Encoding", "br");
      headers.set("Vary", "Accept-Encoding");
      encodeBody = "manual";
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
    ...(encodeBody ? { encodeBody } : {}),
  });
}

function discoveryResponse(request: Request, pathname: string, agentSite: boolean): Response {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const origin = agentSite ? AGENT_ORIGIN : CANONICAL_ORIGIN;
  const blogPaths = [
    "/blog",
    ...blogIndex.posts
      .filter(post => {
        const canonical = (post as { canonical?: string }).canonical;
        if (!canonical) return true;
        try {
          const parsed = new URL(canonical);
          const expected = `${CANONICAL_ORIGIN}/blog/${post.slug}`;
          return `${parsed.origin}${normalizeRoute(parsed.pathname)}` === expected;
        } catch {
          return false;
        }
      })
      .map(post => `/blog/${post.slug}`),
  ];
  const paths = agentSite ? [...AGENT_PAGES.keys()] : [...Object.keys(DATABASE_PAGES), ...blogPaths];
  const robots = pathname === "/robots.txt";
  // Only advertise the sitemap. Leave crawler permissions to the zone's managed policy.
  const body = robots
    ? `Sitemap: ${origin}/sitemap.xml\n`
    : `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `  <url><loc>${origin}${path}</loc></url>`).join("\n")}
</urlset>
`;
  return withSecurityHeaders(new Response(request.method === "HEAD" ? null : body, {
    headers: {
      "Content-Type": robots ? "text/plain; charset=utf-8" : "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  }), pathname);
}

async function missingPage(request: Request, env: Env, route: string): Promise<Response> {
  const page = await env.ASSETS.fetch(new Request(new URL(route, request.url), request));
  return withSecurityHeaders(new Response(request.method === "HEAD" ? null : page.body, {
    status: 404, headers: page.headers,
  }), route);
}

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();

  if (host === "www.treedb.ai") {
    return redirectPermanent(`${AGENT_ORIGIN}${url.pathname}${url.search}`);
  }

  const agentSite = host === "treedb.ai";
  const discovery = url.pathname === "/robots.txt" || url.pathname === "/sitemap.xml";
  // treedb.cloud -> 301 to canonical root until hosted SaaS tier launches
  if (host === "treedb.cloud" || host === "www.treedb.cloud") {
    return redirectPermanent(`${CANONICAL_ORIGIN}/`);
  }

  // www.treedb.dev -> 301 to apex treedb.dev
  if (host === "www.treedb.dev") {
    return redirectPermanent(`${CANONICAL_ORIGIN}${url.pathname}${url.search}`);
  }

  // Go vanity module protocol (?go-get=1) across root and all subpackages
  if (!agentSite && url.searchParams.get("go-get") === "1") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }
    const html = renderGoImportHtml(url.pathname);
    return new Response(request.method === "HEAD" ? null : html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (discovery) {
    return discoveryResponse(request, url.pathname, agentSite);
  }

  const path = normalizeRoute(url.pathname);
  if (path === "/install") {
    return redirectPermanent(`${AGENT_ORIGIN}/install.sh${url.search}`);
  }
  if (path === "/cluster" || path === "/cluster/index.html") {
    return redirectPermanent(`${CANONICAL_ORIGIN}/distributed${url.search}`);
  }
  if (path === "/cluster.md") {
    return redirectPermanent(`${CANONICAL_ORIGIN}/distributed.md${url.search}`);
  }

  if (agentSite) {
    if (path === "/agents" || path === "/agents/index.html" || path === "/index.html") {
      return redirectPermanent(`${AGENT_ORIGIN}/${url.search}`);
    }
    const route = path.replace(/\/index\.html$/, "");
    const asset = AGENT_ROUTES.get(route);
    if (asset) {
      url.pathname = asset;
      request = new Request(url.toString(), request);
    } else if (Object.hasOwn(DATABASE_PAGES, route) || Object.values(DATABASE_PAGES).includes(path) || DATABASE_PREVIEWS.has(path)
      || /^\/(?:examples|demo)\//.test(path) || path === "/treedb-deep-reports.zip") {
      return redirectPermanent(`${CANONICAL_ORIGIN}${url.pathname}${url.search}`);
    } else if (!AGENT_ASSETS.has(url.pathname)) {
      return missingPage(request, env, "/agent-404");
    }
  } else {
    // Older browsers may still cache a 301 from .ai/ to .dev/agents.
    // The separate .ai/mcp URL serves the canonical homepage without a loop.
    if (path === "/agents" || path === "/agents/index.html") {
      return redirectPermanent(`${AGENT_ORIGIN}/mcp${url.search}`);
    }
    if (path === "/agents.md" || path === "/agents-llms.txt") {
      const destination = path === "/agents.md" ? path : "/llms.txt";
      return redirectPermanent(`${AGENT_ORIGIN}${destination}${url.search}`);
    }
    if (url.pathname.startsWith(SEARCH_V1_PREFIX)) {
      return handleSearchSnapshot(request, env, url.pathname);
    }
    // Check the path the asset binding would resolve, including escaped bytes.
    let decoded: string;
    try {
      decoded = new URL(CANONICAL_ORIGIN + decodeURIComponent(url.pathname)).pathname;
    } catch {
      return missingPage(request, env, "/404");
    }
    if (/^\/+agent(?:-|s(?:[.\/-]|$))/.test(decoded)) {
      return missingPage(request, env, "/404");
    }
  }

  // Content negotiation: serve clean Markdown alternates when clients send Accept: text/markdown
  const normalized = normalizeRoute(url.pathname);
  const mdPath = MARKDOWN_ALTERNATES[normalized];
  if (mdPath && (request.method === "GET" || request.method === "HEAD") && wantsMarkdown(request)) {
    const mdUrl = new URL(mdPath, url.origin);
    const mdReq = new Request(mdUrl.toString(), { method: request.method, headers: request.headers });
    const mdRes = await env.ASSETS.fetch(mdReq);
    return withSecurityHeaders(mdRes, mdPath, true);
  }

  // Delegate static pages & artifacts to Cloudflare Static Assets binding
  const assetResponse = await env.ASSETS.fetch(request);
  return withSecurityHeaders(assetResponse, url.pathname, Boolean(mdPath));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
} satisfies ExportedHandler<Env>;
