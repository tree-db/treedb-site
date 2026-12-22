// TreeDB zero-dependency lazy-loaded search widget & Range/OPFS client.
// Loaded only when the user opens search (Cmd+K, /, or clicking the trigger).

export const MANIFEST_URL = "/search/v1/manifest.json";
export const BLOCK_SIZE = 128 * 1024; // 128 KiB range blocks
export const MAX_RESULTS = 40;

export const FACETS = ["all", "api", "guides", "docs", "blog", "product"];
export const FACET_LABELS = {
  all: "All",
  api: "API",
  guides: "Guides",
  docs: "Docs",
  blog: "Blog",
  product: "Product",
};

export class SearchUnavailableError extends Error {
  constructor(message, cause = undefined, status = 0) {
    super(message);
    this.name = "SearchUnavailableError";
    this.status = status;
    if (cause !== undefined) this.cause = cause;
  }
}

function sanitizeKey(raw) {
  return String(raw).replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Creates a block cache backed by OPFS when available, with a graceful
 * in-memory Map fallback for private browsing, Node tests, or restricted contexts.
 */
export async function createBlockCache(options = {}) {
  const opfsDirName = options.opfsDirName ?? "treedb-search-v1";
  const memory = new Map();
  const stats = { hits: 0, misses: 0, bytesCached: 0, mode: "memory" };
  let opfsDir = null;

  const storage = options.storage !== undefined
    ? options.storage
    : (typeof navigator !== "undefined" ? navigator.storage : null);

  if (storage && typeof storage.getDirectory === "function") {
    try {
      const root = await storage.getDirectory();
      opfsDir = await root.getDirectoryHandle(opfsDirName, { create: true });
      stats.mode = "opfs";
    } catch {
      opfsDir = null;
      stats.mode = "memory";
    }
  }

  async function get(key) {
    const safeKey = sanitizeKey(key);
    if (memory.has(safeKey)) {
      stats.hits += 1;
      return memory.get(safeKey);
    }
    if (opfsDir) {
      try {
        const fh = await opfsDir.getFileHandle(safeKey, { create: false });
        const file = await fh.getFile();
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (bytes.byteLength > 0) {
          memory.set(safeKey, bytes);
          stats.hits += 1;
          return bytes;
        }
      } catch {
        // Cache miss or unreadable OPFS entry.
      }
    }
    stats.misses += 1;
    return null;
  }

  async function set(key, bytes) {
    const safeKey = sanitizeKey(key);
    const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const prev = memory.get(safeKey);
    memory.set(safeKey, data);
    stats.bytesCached += data.byteLength - (prev ? prev.byteLength : 0);

    if (opfsDir) {
      try {
        const fh = await opfsDir.getFileHandle(safeKey, { create: true });
        if (typeof fh.createWritable === "function") {
          const writable = await fh.createWritable();
          await writable.write(data);
          await writable.close();
        }
      } catch {
        // OPFS write failed (quota/private mode); keep in-memory entry.
      }
    }
  }

  async function clearPrefix(prefix) {
    const safePrefix = sanitizeKey(prefix);
    for (const [key, value] of memory.entries()) {
      if (key.startsWith(safePrefix)) {
        stats.bytesCached -= value.byteLength;
        memory.delete(key);
      }
    }
    if (opfsDir && typeof opfsDir.entries === "function" && typeof opfsDir.removeEntry === "function") {
      try {
        const toDelete = [];
        for await (const [name] of opfsDir.entries()) {
          if (name.startsWith(safePrefix)) toDelete.push(name);
        }
        for (const name of toDelete) {
          await opfsDir.removeEntry(name).catch(() => {});
        }
      } catch {
        // Ignore OPFS cleanup errors.
      }
    }
  }

  async function clearExceptPrefix(prefix) {
    const safePrefix = sanitizeKey(prefix);
    for (const [key, value] of memory.entries()) {
      if (!key.startsWith(safePrefix)) {
        stats.bytesCached -= value.byteLength;
        memory.delete(key);
      }
    }
    if (opfsDir && typeof opfsDir.entries === "function" && typeof opfsDir.removeEntry === "function") {
      try {
        const toDelete = [];
        for await (const [name] of opfsDir.entries()) {
          if (!name.startsWith(safePrefix)) toDelete.push(name);
        }
        for (const name of toDelete) {
          await opfsDir.removeEntry(name).catch(() => {});
        }
      } catch {
        // Ignore OPFS cleanup errors.
      }
    }
  }

  return {
    get mode() {
      return opfsDir ? "opfs" : "memory";
    },
    get,
    set,
    clearPrefix,
    clearExceptPrefix,
    stats() {
      return { ...stats, entries: memory.size };
    },
  };
}

/**
 * Resolves a snapshot object URL from a manifest entry.
 */
export function resolveSnapshotAssetUrl(manifest, assetPath) {
  if (!assetPath) return null;
  if (/^https?:\/\//.test(assetPath) || assetPath.startsWith("/")) {
    return assetPath;
  }
  const prefix = String(manifest?.prefix ?? "search/v1").replace(/^\/+|\/+$/g, "");
  const snapshotId = manifest?.snapshot_id ? String(manifest.snapshot_id).replace(/^\/+|\/+$/g, "") : "";
  const cleanAsset = String(assetPath).replace(/^\/+/, "");
  if (snapshotId) {
    return `/${prefix}/snapshots/${snapshotId}/${cleanAsset}`;
  }
  return `/${prefix}/${cleanAsset}`;
}

/**
 * Creates an HTTP 206 Range client backed by a block cache (OPFS or memory)
 * with single-shot manifest refresh & retry on 404 stale snapshot responses.
 */
export function createRangeClient(options = {}) {
  const fetchImpl = options.fetchImpl ?? (typeof fetch !== "undefined" ? fetch.bind(globalThis) : null);
  const manifestUrl = options.manifestUrl ?? MANIFEST_URL;
  const blockSize = options.blockSize ?? BLOCK_SIZE;
  let cachePromise = options.cache ? Promise.resolve(options.cache) : null;
  let manifest = null;

  const metrics = {
    requests: 0,
    networkBytes: 0,
    retries: 0,
    manifestLoads: 0,
    lastLatencyMs: 0,
  };

  async function getCache() {
    if (!cachePromise) {
      cachePromise = createBlockCache();
    }
    return cachePromise;
  }

  async function loadManifest(forceRefresh = false) {
    if (!fetchImpl) {
      throw new SearchUnavailableError("Fetch API is unavailable in this environment.");
    }
    if (manifest && !forceRefresh) {
      return manifest;
    }
    const previousId = manifest?.snapshot_id ?? null;
    metrics.requests += 1;
    metrics.manifestLoads += 1;
    let res;
    try {
      res = await fetchImpl(manifestUrl, forceRefresh ? { cache: "no-store" } : {});
    } catch (err) {
      throw new SearchUnavailableError("Unable to reach search manifest (offline or network error).", err, 0);
    }
    if (!res || !res.ok) {
      const status = res?.status ?? 0;
      throw new SearchUnavailableError(
        status === 404
          ? "Search index is not published in this environment yet."
          : `Search manifest request failed (HTTP ${status}).`,
        undefined,
        status,
      );
    }
    let parsed;
    try {
      const text = await res.text();
      metrics.networkBytes += text.length;
      parsed = JSON.parse(text);
    } catch (err) {
      throw new SearchUnavailableError("Search manifest returned invalid JSON.", err, res.status);
    }
    if (!parsed || typeof parsed !== "object") {
      throw new SearchUnavailableError("Search manifest is empty or malformed.", undefined, res.status);
    }
    manifest = parsed;
    if (manifest.snapshot_id) {
      const cache = await getCache();
      if (typeof cache.clearExceptPrefix === "function") {
        await cache.clearExceptPrefix(`${manifest.snapshot_id}:`);
      } else if (previousId && previousId !== manifest.snapshot_id) {
        await cache.clearPrefix(`${previousId}:`);
      }
    }
    return manifest;
  }

  async function fetchBlock(url, snapshotId, resourceKey, blockIndex, blockStart, blockEnd) {
    const cache = await getCache();
    const cacheKey = `${snapshotId}:${resourceKey}:${blockIndex}`;
    const cached = await cache.get(cacheKey);
    if (cached) {
      return { bytes: cached, status: 200, fromCache: true };
    }

    metrics.requests += 1;
    const res = await fetchImpl(url, {
      headers: {
        Range: `bytes=${blockStart}-${blockEnd}`,
      },
    });
    if (res.status === 404) {
      return { bytes: null, status: 404, fromCache: false };
    }
    if (res.status !== 206 && res.status !== 200) {
      throw new SearchUnavailableError(`Search range request failed (HTTP ${res.status}).`, undefined, res.status);
    }
    const raw = new Uint8Array(await res.arrayBuffer());
    metrics.networkBytes += raw.byteLength;

    if (res.status === 200 && raw.byteLength > blockSize && blockStart > 0) {
      const sliced = raw.subarray(blockStart, Math.min(blockEnd + 1, raw.byteLength));
      await cache.set(cacheKey, sliced);
      return { bytes: sliced, status: 200, fromCache: false };
    }

    await cache.set(cacheKey, raw);
    return { bytes: raw, status: res.status, fromCache: false };
  }

  async function fetchRange(assetPath, offset, length) {
    const t0 = performanceNow();
    if (!fetchImpl) {
      throw new SearchUnavailableError("Fetch API is unavailable in this environment.");
    }
    if (offset < 0 || length < 0) {
      throw new RangeError("Offset and length must be non-negative.");
    }
    if (length === 0) {
      return new Uint8Array(0);
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const currentManifest = await loadManifest(attempt > 0);
      const snapshotId = currentManifest.snapshot_id ?? "default";
      const url = resolveSnapshotAssetUrl(currentManifest, assetPath);
      const resourceKey = sanitizeKey(assetPath);

      const startBlock = Math.floor(offset / blockSize);
      const endOffset = offset + length - 1;
      const endBlock = Math.floor(endOffset / blockSize);
      const chunks = [];
      let stale = false;

      for (let b = startBlock; b <= endBlock; b += 1) {
        const bStart = b * blockSize;
        const bEnd = bStart + blockSize - 1;
        const result = await fetchBlock(url, snapshotId, resourceKey, b, bStart, bEnd);
        if (result.status === 404) {
          stale = true;
          break;
        }
        chunks.push({ start: bStart, bytes: result.bytes });
      }

      if (stale) {
        if (attempt === 0) {
          metrics.retries += 1;
          const cache = await getCache();
          await cache.clearPrefix(`${snapshotId}:`);
          continue;
        }
        throw new SearchUnavailableError("Search snapshot object not found after refresh (HTTP 404).", undefined, 404);
      }

      const out = new Uint8Array(length);
      let written = 0;
      for (const chunk of chunks) {
        const copyStart = Math.max(0, offset - chunk.start);
        const available = chunk.bytes.byteLength - copyStart;
        if (available <= 0) continue;
        const take = Math.min(available, length - written);
        out.set(chunk.bytes.subarray(copyStart, copyStart + take), written);
        written += take;
        if (written >= length) break;
      }
      metrics.lastLatencyMs = performanceNow() - t0;
      return written < length ? out.subarray(0, written) : out;
    }

    throw new SearchUnavailableError("Unable to fetch search range after retry.", undefined, 404);
  }

  async function fetchFull(assetPath) {
    const t0 = performanceNow();
    if (!fetchImpl) {
      throw new SearchUnavailableError("Fetch API is unavailable in this environment.");
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const currentManifest = await loadManifest(attempt > 0);
      const snapshotId = currentManifest.snapshot_id ?? "default";
      const url = resolveSnapshotAssetUrl(currentManifest, assetPath);
      const cache = await getCache();
      const cacheKey = `${snapshotId}:full:${sanitizeKey(assetPath)}`;
      const cached = await cache.get(cacheKey);
      if (cached) {
        metrics.lastLatencyMs = performanceNow() - t0;
        return cached;
      }

      metrics.requests += 1;
      let res;
      try {
        res = await fetchImpl(url);
      } catch (err) {
        throw new SearchUnavailableError("Network error while loading search data.", err, 0);
      }
      if (res.status === 404) {
        if (attempt === 0) {
          metrics.retries += 1;
          await cache.clearPrefix(`${snapshotId}:`);
          continue;
        }
        throw new SearchUnavailableError("Search asset not found after refresh (HTTP 404).", undefined, 404);
      }
      if (!res.ok) {
        throw new SearchUnavailableError(`Search asset request failed (HTTP ${res.status}).`, undefined, res.status);
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      metrics.networkBytes += bytes.byteLength;
      await cache.set(cacheKey, bytes);
      metrics.lastLatencyMs = performanceNow() - t0;
      return bytes;
    }

    throw new SearchUnavailableError("Unable to fetch search asset after retry.", undefined, 404);
  }

  async function getStats() {
    const cache = await getCache();
    return {
      ...metrics,
      snapshotId: manifest?.snapshot_id ?? null,
      cache: cache.stats(),
    };
  }

  return {
    loadManifest,
    fetchRange,
    fetchFull,
    getStats,
    getManifest: () => manifest,
  };
}

function performanceNow() {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

/**
 * Parses newline-delimited JSON corpus documents.
 */
export function parseJsonl(text) {
  const docs = [];
  if (!text) return docs;
  const lines = String(text).split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && parsed.title) {
        docs.push(parsed);
      }
    } catch {
      // Skip malformed line defensively.
    }
  }
  return docs;
}

export function normalizeQuery(query) {
  return String(query ?? "").trim().toLowerCase();
}

export function tokenizeQuery(query) {
  const normalized = normalizeQuery(query);
  if (!normalized) return [];
  return [...new Set(normalized.split(/[\s,;:()[\]{}]+/).filter(Boolean))];
}

function countOccurrences(haystack, needle) {
  if (!haystack || !needle) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = haystack.indexOf(needle, idx)) !== -1) {
    count += 1;
    idx += needle.length;
  }
  return count;
}

/**
 * Resolves a same-origin relative URL with the best #heading anchor.
 */
export function resolveDeepLink(doc, matchedHeading = null) {
  let pathname = "/";
  let existingHash = "";
  const rawUrl = String(doc?.url ?? "/");
  try {
    const parsed = new URL(rawUrl, "https://treedb.dev");
    pathname = parsed.pathname || "/";
    existingHash = parsed.hash || "";
  } catch {
    pathname = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
  }

  const anchor = matchedHeading?.id
    ? String(matchedHeading.id).replace(/^#/, "")
    : doc?.anchor
      ? String(doc.anchor).replace(/^#/, "")
      : existingHash.replace(/^#/, "");

  return anchor ? `${pathname}#${encodeURIComponent(anchor)}` : pathname;
}

/**
 * Extracts a concise context snippet centered around the first matching token.
 */
export function buildSnippet(doc, tokens, maxLen = 160) {
  const summary = String(doc?.summary ?? "").trim();
  const body = String(doc?.body ?? "").replace(/\s+/g, " ").trim();
  if (!tokens || tokens.length === 0) {
    const base = summary || body;
    return base.length > maxLen ? `${base.slice(0, maxLen - 1).trimEnd()}…` : base;
  }

  const lowerSummary = summary.toLowerCase();
  if (tokens.some(t => lowerSummary.includes(t))) {
    return summary.length > maxLen ? `${summary.slice(0, maxLen - 1).trimEnd()}…` : summary;
  }

  const lowerBody = body.toLowerCase();
  let firstIdx = -1;
  for (const t of tokens) {
    const idx = lowerBody.indexOf(t);
    if (idx !== -1 && (firstIdx === -1 || idx < firstIdx)) {
      firstIdx = idx;
    }
  }
  if (firstIdx === -1) {
    const base = summary || body;
    return base.length > maxLen ? `${base.slice(0, maxLen - 1).trimEnd()}…` : base;
  }

  const start = Math.max(0, firstIdx - Math.floor(maxLen * 0.3));
  const end = Math.min(body.length, start + maxLen);
  let slice = body.slice(start, end).trim();
  if (start > 0) slice = `…${slice}`;
  if (end < body.length) slice = `${slice}…`;
  return slice;
}

/**
 * Scores a document against tokenized query terms.
 * Returns null if not all tokens match.
 */
export function scoreDocument(doc, tokens, rawQuery = "") {
  if (!tokens.length) {
    return { score: 1, matchedHeading: null, snippet: buildSnippet(doc, []) };
  }

  const title = String(doc.title ?? "").toLowerCase();
  const sectionTitle = String(doc.section_title ?? "").toLowerCase();
  const summary = String(doc.summary ?? "").toLowerCase();
  const body = String(doc.body ?? "").toLowerCase();
  const tags = Array.isArray(doc.tags) ? doc.tags.map(t => String(t).toLowerCase()) : [];
  const tagsJoined = tags.join(" ");
  const headings = Array.isArray(doc.headings) ? doc.headings : [];

  let score = 0;
  let bestHeading = null;
  let bestHeadingHits = 0;

  // Exact/phrase match bonuses.
  const phrase = normalizeQuery(rawQuery);
  if (phrase && title === phrase) score += 100;
  else if (phrase && title.startsWith(phrase)) score += 60;
  else if (phrase && title.includes(phrase)) score += 35;

  for (const token of tokens) {
    let matched = false;

    if (title.includes(token)) {
      matched = true;
      score += 20;
      if (title.startsWith(token)) score += 8;
    }

    if (sectionTitle.includes(token)) {
      matched = true;
      score += 8;
    }

    if (tagsJoined.includes(token)) {
      matched = true;
      score += 10;
    }

    for (const h of headings) {
      const hText = String(h?.text ?? "").toLowerCase();
      if (hText.includes(token)) {
        matched = true;
        score += 12;
        const hits = tokens.filter(t => hText.includes(t)).length;
        if (hits > bestHeadingHits && h?.id) {
          bestHeadingHits = hits;
          bestHeading = { id: h.id, text: h.text };
        }
      }
    }

    if (summary.includes(token)) {
      matched = true;
      score += 6;
    }

    const bodyHits = countOccurrences(body, token);
    if (bodyHits > 0) {
      matched = true;
      score += Math.min(bodyHits, 5) * 2;
    }

    if (!matched) {
      return null;
    }
  }

  // Slight editorial boost for guides/docs/product over dense individual symbols on tie.
  if (doc.section === "product" || doc.section === "docs" || doc.section === "guides" || doc.section === "blog") {
    score += 1.5;
  }

  return {
    score,
    matchedHeading: bestHeading,
    snippet: buildSnippet(doc, tokens),
  };
}

export function filterByFacet(items, facet = "all") {
  const f = String(facet ?? "all").toLowerCase();
  if (!f || f === "all") return items;
  return items.filter(item => {
    const doc = item?.doc ?? item;
    return String(doc?.section ?? "").toLowerCase() === f;
  });
}

/**
 * Searches documents with ranking, facet filtering, deep-link anchors, and facet counts.
 */
export function searchDocuments(docs, query, options = {}) {
  const t0 = performanceNow();
  const facet = String(options.facet ?? "all").toLowerCase();
  const limit = options.limit ?? MAX_RESULTS;
  const rawQuery = normalizeQuery(query);
  const tokens = tokenizeQuery(rawQuery);

  const scored = [];
  for (const doc of docs) {
    const result = scoreDocument(doc, tokens, rawQuery);
    if (!result) continue;
    scored.push({
      doc,
      score: result.score,
      matchedHeading: result.matchedHeading,
      href: resolveDeepLink(doc, result.matchedHeading),
      snippet: result.snippet,
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return String(a.doc.title ?? "").localeCompare(String(b.doc.title ?? ""));
  });

  const facetCounts = { all: scored.length, api: 0, guides: 0, docs: 0, blog: 0, product: 0 };
  for (const item of scored) {
    const section = String(item.doc.section ?? "").toLowerCase();
    if (section in facetCounts && section !== "all") {
      facetCounts[section] += 1;
    }
  }

  const filtered = filterByFacet(scored, facet);
  const results = filtered.slice(0, limit);
  const tookMs = Math.max(0, performanceNow() - t0);

  return { results, facetCounts, total: filtered.length, tookMs };
}

/**
 * Pure keyboard navigation index helper.
 */
export function nextActiveIndex(currentIndex, key, totalCount) {
  if (!totalCount || totalCount <= 0) return -1;
  if (key === "ArrowDown") {
    return currentIndex < 0 ? 0 : (currentIndex + 1) % totalCount;
  }
  if (key === "ArrowUp") {
    return currentIndex <= 0 ? totalCount - 1 : currentIndex - 1;
  }
  if (key === "Home") {
    return 0;
  }
  if (key === "End") {
    return totalCount - 1;
  }
  return currentIndex;
}

/**
 * Pure state reducer for the search modal.
 */
export function reduceModalState(state, event) {
  switch (event.type) {
    case "OPEN":
      return { ...state, open: true };
    case "CLOSE":
      return { ...state, open: false, activeIndex: state.results.length ? 0 : -1 };
    case "SET_QUERY":
      return { ...state, query: event.query, activeIndex: 0 };
    case "SET_FACET":
      return { ...state, facet: event.facet, activeIndex: 0 };
    case "SET_RESULTS": {
      const results = event.results ?? [];
      return {
        ...state,
        results,
        facetCounts: event.facetCounts ?? state.facetCounts,
        total: event.total ?? results.length,
        tookMs: event.tookMs ?? 0,
        activeIndex: results.length > 0 ? 0 : -1,
      };
    }
    case "MOVE":
      return {
        ...state,
        activeIndex: nextActiveIndex(state.activeIndex, event.key, state.results.length),
      };
    case "SET_ACTIVE":
      return {
        ...state,
        activeIndex: event.index,
      };
    case "SET_STATUS":
      return {
        ...state,
        status: event.status,
        error: event.error ?? null,
      };
    default:
      return state;
  }
}

export function createInitialModalState() {
  return {
    open: false,
    status: "idle", // idle | loading | ready | error
    error: null,
    query: "",
    facet: "all",
    results: [],
    facetCounts: { all: 0, api: 0, guides: 0, docs: 0, blog: 0, product: 0 },
    total: 0,
    tookMs: 0,
    activeIndex: -1,
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function highlightText(text, tokens) {
  const safe = escapeHtml(text);
  if (!tokens.length) return safe;
  const escapedTokens = tokens
    .filter(t => t.length >= 2)
    .sort((a, b) => b.length - a.length)
    .map(t => escapeHtml(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!escapedTokens.length) return safe;
  const re = new RegExp(`(${escapedTokens.join("|")})`, "gi");
  return safe.replace(re, "<mark>$1</mark>");
}

let activeController = null;

/**
 * Loads the corpus using the manifest + Range/OPFS client.
 */
export async function loadCorpusFromClient(client) {
  const manifest = await client.loadManifest(false);
  const documentsAsset = manifest.documents_path ?? manifest.documents ?? "documents.jsonl";
  const bytes = await client.fetchFull(documentsAsset);
  const decoder = new TextDecoder();
  const docs = parseJsonl(decoder.decode(bytes));
  return { manifest, docs };
}

/**
 * Mounts and controls the lazy-loaded TreeDB search modal in the browser.
 */
export function mountSearchWidget(options = {}) {
  if (typeof document === "undefined") {
    return null;
  }
  if (activeController && !options.forceNew) {
    return activeController;
  }

  const client = options.client ?? createRangeClient({ manifestUrl: options.manifestUrl ?? MANIFEST_URL });
  let state = createInitialModalState();
  let corpus = [];
  let corpusLoaded = false;
  let loadPromise = null;
  let lastFocused = null;
  let backdrop = null;
  let inputEl = null;
  let resultsEl = null;
  let tabsEl = null;
  let statusEl = null;
  let footerMetaEl = null;

  function dispatch(event) {
    state = reduceModalState(state, event);
  }

  function ensureDom() {
    if (backdrop) return;

    backdrop = document.createElement("div");
    backdrop.className = "treedb-search-backdrop";
    backdrop.dataset.treedbSearchModal = "true";
    backdrop.hidden = true;

    backdrop.innerHTML = `
      <div class="treedb-search-dialog" role="dialog" aria-modal="true" aria-label="Search TreeDB">
        <div class="treedb-search-header">
          <svg class="treedb-search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <path d="m20 20-3.5-3.5"></path>
          </svg>
          <input
            class="treedb-search-input"
            type="search"
            placeholder="Search API symbols, guides, docs, blog, and product pages..."
            autocomplete="off"
            spellcheck="false"
            aria-label="Search TreeDB"
            aria-controls="treedb-search-results"
            aria-autocomplete="list"
            role="combobox"
            aria-expanded="true"
          />
          <button class="treedb-search-close" type="button" aria-label="Close search">Esc</button>
        </div>
        <div class="treedb-search-tabs" role="tablist" aria-label="Filter results by section">
          ${FACETS.map(facet => `
            <button
              class="treedb-search-tab"
              type="button"
              role="tab"
              data-facet="${facet}"
              aria-selected="${facet === "all" ? "true" : "false"}"
            >
              <span>${FACET_LABELS[facet]}</span>
              <span class="treedb-search-tab-count" data-facet-count="${facet}">0</span>
            </button>
          `).join("")}
        </div>
        <div class="treedb-search-status" role="status" aria-live="polite" hidden></div>
        <ul id="treedb-search-results" class="treedb-search-results" role="listbox" aria-label="Search results"></ul>
        <div class="treedb-search-footer">
          <div class="treedb-search-hints">
            <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
            <span><kbd>Enter</kbd> open</span>
            <span><kbd>Esc</kbd> close</span>
          </div>
          <div class="treedb-search-meta" data-search-meta></div>
        </div>
      </div>
    `;

    inputEl = backdrop.querySelector(".treedb-search-input");
    resultsEl = backdrop.querySelector(".treedb-search-results");
    tabsEl = backdrop.querySelector(".treedb-search-tabs");
    statusEl = backdrop.querySelector(".treedb-search-status");
    footerMetaEl = backdrop.querySelector("[data-search-meta]");

    backdrop.addEventListener("click", event => {
      if (event.target === backdrop) close();
    });

    backdrop.querySelector(".treedb-search-close").addEventListener("click", () => close());

    inputEl.addEventListener("input", () => {
      dispatch({ type: "SET_QUERY", query: inputEl.value });
      runSearch();
    });

    inputEl.addEventListener("keydown", event => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        dispatch({ type: "MOVE", key: event.key });
        renderResults();
        scrollActiveIntoView();
      } else if (event.key === "Enter") {
        if (state.activeIndex >= 0 && state.results[state.activeIndex]) {
          event.preventDefault();
          const target = state.results[state.activeIndex];
          close();
          window.location.href = target.href;
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    });

    tabsEl.addEventListener("click", event => {
      const btn = event.target.closest("[data-facet]");
      if (!btn) return;
      dispatch({ type: "SET_FACET", facet: btn.dataset.facet });
      runSearch();
      inputEl.focus();
    });

    resultsEl.addEventListener("mousemove", event => {
      const item = event.target.closest("[data-result-index]");
      if (!item) return;
      const idx = Number(item.dataset.resultIndex);
      if (Number.isInteger(idx) && idx !== state.activeIndex) {
        dispatch({ type: "SET_ACTIVE", index: idx });
        updateActiveHighlight();
      }
    });

    resultsEl.addEventListener("click", event => {
      const link = event.target.closest("a");
      if (link) close();
    });

    document.body.appendChild(backdrop);
  }

  function scrollActiveIntoView() {
    if (!resultsEl || state.activeIndex < 0) return;
    const el = resultsEl.querySelector(`[data-result-index="${state.activeIndex}"]`);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest" });
    }
  }

  function updateActiveDescendant() {
    if (!inputEl) return;
    if (state.status === "ready" && state.activeIndex >= 0 && state.activeIndex < state.results.length) {
      inputEl.setAttribute("aria-activedescendant", `treedb-search-option-${state.activeIndex}`);
    } else {
      inputEl.removeAttribute("aria-activedescendant");
    }
  }

  function updateActiveHighlight() {
    if (!resultsEl) return;
    for (const li of resultsEl.querySelectorAll("[data-result-index]")) {
      const active = Number(li.dataset.resultIndex) === state.activeIndex;
      li.classList.toggle("is-active", active);
      li.setAttribute("aria-selected", active ? "true" : "false");
    }
    updateActiveDescendant();
  }

  function renderTabs() {
    if (!tabsEl) return;
    for (const btn of tabsEl.querySelectorAll("[data-facet]")) {
      const facet = btn.dataset.facet;
      const selected = state.facet === facet;
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      btn.classList.toggle("is-active", selected);
      const countEl = btn.querySelector("[data-facet-count]");
      if (countEl) countEl.textContent = String(state.facetCounts[facet] ?? 0);
    }
  }

  function renderStatus() {
    if (!statusEl) return;
    if (state.status === "loading") {
      statusEl.hidden = false;
      statusEl.className = "treedb-search-status is-loading";
      statusEl.textContent = "Loading search index…";
    } else if (state.status === "error") {
      statusEl.hidden = false;
      statusEl.className = "treedb-search-status is-error";
      statusEl.innerHTML = `
        <span>${escapeHtml(state.error ?? "Search is temporarily unavailable.")}</span>
        <button type="button" class="treedb-search-retry">Retry</button>
      `;
      const retryBtn = statusEl.querySelector(".treedb-search-retry");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          loadPromise = null;
          corpusLoaded = false;
          void ensureLoaded();
        });
      }
    } else {
      statusEl.hidden = true;
      statusEl.textContent = "";
    }
  }

  function renderResults() {
    renderTabs();
    renderStatus();
    if (!resultsEl) return;

    if (state.status !== "ready") {
      resultsEl.innerHTML = "";
      updateActiveDescendant();
      return;
    }

    if (state.results.length === 0) {
      const message = state.query.trim()
        ? `No matches for "${escapeHtml(state.query.trim())}" in ${FACET_LABELS[state.facet] ?? "All"}.`
        : "Type to search TreeDB documentation, API symbols, guides, and blog posts.";
      resultsEl.innerHTML = `<li class="treedb-search-empty">${message}</li>`;
      updateActiveDescendant();
      return;
    }

    const tokens = tokenizeQuery(state.query);
    resultsEl.innerHTML = state.results.map((item, idx) => {
      const active = idx === state.activeIndex;
      const sectionLabel = FACET_LABELS[item.doc.section] ?? item.doc.section ?? "Docs";
      const headingChip = item.matchedHeading?.text
        ? `<span class="treedb-search-anchor">#${escapeHtml(item.matchedHeading.text)}</span>`
        : "";
      return `
        <li
          id="treedb-search-option-${idx}"
          class="treedb-search-item${active ? " is-active" : ""}"
          role="option"
          aria-selected="${active ? "true" : "false"}"
          data-result-index="${idx}"
        >
          <a class="treedb-search-link" href="${escapeHtml(item.href)}">
            <div class="treedb-search-item-top">
              <span class="treedb-search-title">${highlightText(item.doc.title, tokens)}</span>
              <span class="treedb-search-badge">${escapeHtml(sectionLabel)}</span>
            </div>
            <div class="treedb-search-item-meta">
              <span class="treedb-search-path">${escapeHtml(item.href)}</span>
              ${headingChip}
            </div>
            ${item.snippet ? `<p class="treedb-search-snippet">${highlightText(item.snippet, tokens)}</p>` : ""}
          </a>
        </li>
      `;
    }).join("");
    updateActiveDescendant();
  }

  async function renderFooterMeta() {
    if (!footerMetaEl) return;
    try {
      const stats = await client.getStats();
      const mode = stats.cache?.mode ?? "memory";
      const ms = state.tookMs > 0 ? `${state.tookMs.toFixed(1)} ms` : "";
      const parts = [ms, state.status === "ready" ? `${state.total} matches` : "", mode].filter(Boolean);
      footerMetaEl.textContent = parts.join(" · ");
    } catch {
      footerMetaEl.textContent = "";
    }
  }

  function runSearch() {
    if (!corpusLoaded) {
      renderResults();
      return;
    }
    const out = searchDocuments(corpus, state.query, { facet: state.facet, limit: MAX_RESULTS });
    dispatch({
      type: "SET_RESULTS",
      results: out.results,
      facetCounts: out.facetCounts,
      total: out.total,
      tookMs: out.tookMs,
    });
    renderResults();
    void renderFooterMeta();
  }

  async function ensureLoaded() {
    if (corpusLoaded) {
      runSearch();
      return;
    }
    if (loadPromise) return loadPromise;

    dispatch({ type: "SET_STATUS", status: "loading" });
    renderStatus();

    loadPromise = (async () => {
      try {
        const loaded = await loadCorpusFromClient(client);
        corpus = loaded.docs;
        corpusLoaded = true;
        dispatch({ type: "SET_STATUS", status: "ready" });
        runSearch();
      } catch (err) {
        const msg = err instanceof SearchUnavailableError
          ? err.message
          : "Search index is unavailable right now.";
        dispatch({ type: "SET_STATUS", status: "error", error: msg });
        renderResults();
        void renderFooterMeta();
      } finally {
        loadPromise = null;
      }
    })();

    return loadPromise;
  }

  function open() {
    ensureDom();
    if (!state.open) {
      lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dispatch({ type: "OPEN" });
      backdrop.hidden = false;
      document.documentElement.classList.add("treedb-search-open");
      inputEl.focus();
      inputEl.select();
      void ensureLoaded();
    } else if (inputEl) {
      inputEl.focus();
    }
  }

  function close() {
    if (!backdrop || !state.open) return;
    dispatch({ type: "CLOSE" });
    backdrop.hidden = true;
    document.documentElement.classList.remove("treedb-search-open");
    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
    lastFocused = null;
  }

  function getFocusableElements() {
    if (!backdrop) return [];
    const dialog = backdrop.querySelector(".treedb-search-dialog");
    if (!dialog) return [];
    return [...dialog.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )].filter(el => el instanceof HTMLElement && !el.hidden && el.offsetParent !== null);
  }

  function onGlobalKeydown(event) {
    if (!state.open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "Tab") {
      const focusables = getFocusableElements();
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const dialog = backdrop?.querySelector(".treedb-search-dialog");
      if (event.shiftKey) {
        if (active === first || !dialog?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }
  }
  document.addEventListener("keydown", onGlobalKeydown);

  activeController = {
    open,
    close,
    getState: () => ({ ...state }),
    getStats: () => client.getStats(),
    destroy() {
      document.removeEventListener("keydown", onGlobalKeydown);
      if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      backdrop = null;
      activeController = null;
    },
  };

  if (typeof window !== "undefined") {
    window.__treedbSearch = activeController;
  }

  return activeController;
}

export function openSearch() {
  const controller = mountSearchWidget();
  controller?.open();
}
