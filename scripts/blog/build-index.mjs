import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const REQUIRED_FRONTMATTER_KEYS = [
  "title",
  "slug",
  "date",
  "author",
  "summary",
  "tags",
];

export const OPTIONAL_FRONTMATTER_KEYS = ["draft", "updated", "canonical"];

export const ALLOWED_FRONTMATTER_KEYS = new Set([
  ...REQUIRED_FRONTMATTER_KEYS,
  ...OPTIONAL_FRONTMATTER_KEYS,
]);

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:Z|([+-])(\d{2}):(\d{2})))?$/;

const WORDS_PER_MINUTE = 220;

export function parseISODateNanos(value) {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return null;
  const frac = match[7] ?? "";
  const withoutFrac = frac ? value.replace(`.${frac}`, "") : value;
  const wholeMs = Date.parse(withoutFrac);
  if (!Number.isFinite(wholeMs)) return null;
  const wholeSec = BigInt(Math.trunc(wholeMs / 1000));
  const nanos = BigInt(frac.padEnd(9, "0"));
  return wholeSec * 1_000_000_000n + nanos;
}

export function compareISODates(a, b) {
  const na = parseISODateNanos(a);
  const nb = parseISODateNanos(b);
  if (na !== null && nb !== null) {
    return na < nb ? -1 : na > nb ? 1 : 0;
  }
  const delta = Date.parse(a) - Date.parse(b);
  return delta < 0 ? -1 : delta > 0 ? 1 : 0;
}

export function isValidISODate(value) {
  if (typeof value !== "string") return false;
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (
    calendar.getUTCFullYear() !== year ||
    calendar.getUTCMonth() !== month - 1 ||
    calendar.getUTCDate() !== day
  ) {
    return false;
  }

  if (match[4] !== undefined) {
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    if (hour > 23 || minute > 59 || second > 59) return false;
    if (match[7] !== undefined) {
      const tzHour = Number(match[8]);
      const tzMinute = Number(match[9]);
      if (tzHour > 23 || tzMinute > 59) return false;
    }
  }

  return Number.isFinite(Date.parse(value));
}

function parseScalar(raw, sourceLabel, lineNo) {
  const value = raw.trim();
  if (value === "") return "";
  if (value === "true") return true;
  if (value === "false") return false;

  if (value.startsWith('"')) {
    if (!value.endsWith('"') || value.length < 2) {
      throw new Error(`${sourceLabel}:${lineNo}: unterminated double-quoted string`);
    }
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`${sourceLabel}:${lineNo}: invalid double-quoted string`);
    }
  }

  if (value.startsWith("'")) {
    if (!value.endsWith("'") || value.length < 2) {
      throw new Error(`${sourceLabel}:${lineNo}: unterminated single-quoted string`);
    }
    return value.slice(1, -1).replaceAll("''", "'");
  }

  return value;
}

function parseInlineArray(raw, sourceLabel, lineNo) {
  const inner = raw.slice(1, -1).trim();
  if (inner === "") return [];

  const items = [];
  let current = "";
  let quote = null;

  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      current += ch;
      if (ch === "\\" && quote === '"' && i + 1 < inner.length) {
        current += inner[i + 1];
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === ",") {
      items.push(parseScalar(current, sourceLabel, lineNo));
      current = "";
      continue;
    }
    current += ch;
  }

  if (quote) {
    throw new Error(`${sourceLabel}:${lineNo}: unterminated quote in array`);
  }
  items.push(parseScalar(current, sourceLabel, lineNo));
  return items;
}

export function parseFrontmatter(raw, sourceLabel = "<unknown>") {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    throw new Error(`${sourceLabel}: missing opening frontmatter delimiter "---"`);
  }

  const endMarker = "\n---";
  let closingIndex = -1;
  let searchFrom = 4;
  while (searchFrom < normalized.length) {
    const idx = normalized.indexOf(endMarker, searchFrom);
    if (idx === -1) break;
    const after = normalized[idx + endMarker.length];
    if (after === "\n" || after === undefined) {
      closingIndex = idx;
      break;
    }
    searchFrom = idx + 1;
  }

  if (closingIndex === -1) {
    throw new Error(`${sourceLabel}: missing closing frontmatter delimiter "---"`);
  }

  const headerBlock = normalized.slice(4, closingIndex);
  const body = normalized.slice(closingIndex + endMarker.length).replace(/^\n/, "");

  const data = {};
  const lines = headerBlock.split("\n");
  let activeArrayKey = null;

  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 2;
    const line = lines[i];
    if (line.trim() === "" || line.trimStart().startsWith("#")) {
      continue;
    }

    const listMatch = /^\s+-\s+(.*)$/.exec(line);
    if (listMatch) {
      if (!activeArrayKey) {
        throw new Error(`${sourceLabel}:${lineNo}: unexpected list item outside array field`);
      }
      data[activeArrayKey].push(parseScalar(listMatch[1], sourceLabel, lineNo));
      continue;
    }

    activeArrayKey = null;
    const kvMatch = /^([A-Za-z_][A-Za-z0-9_-]*):(?:\s*(.*))?$/.exec(line);
    if (!kvMatch) {
      throw new Error(`${sourceLabel}:${lineNo}: invalid frontmatter line "${line}"`);
    }

    const key = kvMatch[1];
    const rest = (kvMatch[2] ?? "").trim();
    if (Object.hasOwn(data, key)) {
      throw new Error(`${sourceLabel}:${lineNo}: duplicate frontmatter key "${key}"`);
    }

    if (rest === "") {
      data[key] = [];
      activeArrayKey = key;
    } else if (rest.startsWith("[")) {
      if (!rest.endsWith("]")) {
        throw new Error(`${sourceLabel}:${lineNo}: unterminated inline array for "${key}"`);
      }
      data[key] = parseInlineArray(rest, sourceLabel, lineNo);
    } else {
      data[key] = parseScalar(rest, sourceLabel, lineNo);
    }
  }

  return { data, body };
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function validateFrontmatter(input, sourceLabel = "<unknown>") {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error(`${sourceLabel}: frontmatter must be an object`);
  }

  for (const key of Object.keys(input)) {
    if (!ALLOWED_FRONTMATTER_KEYS.has(key)) {
      throw new Error(`${sourceLabel}: unknown frontmatter field "${key}"`);
    }
  }

  for (const key of REQUIRED_FRONTMATTER_KEYS) {
    if (!Object.hasOwn(input, key)) {
      throw new Error(`${sourceLabel}: missing required frontmatter field "${key}"`);
    }
  }

  const { title, slug, date, author, summary, tags } = input;

  if (!isNonEmptyString(title)) {
    throw new Error(`${sourceLabel}: "title" must be a non-empty string`);
  }
  if (!isNonEmptyString(slug) || !SLUG_PATTERN.test(slug.trim())) {
    throw new Error(`${sourceLabel}: "slug" must be lowercase kebab-case`);
  }
  if (!isNonEmptyString(date) || !isValidISODate(date.trim())) {
    throw new Error(`${sourceLabel}: "date" must be a valid ISO-8601 date`);
  }
  if (!isNonEmptyString(author)) {
    throw new Error(`${sourceLabel}: "author" must be a non-empty string`);
  }
  if (!isNonEmptyString(summary)) {
    throw new Error(`${sourceLabel}: "summary" must be a non-empty string`);
  }
  if (!Array.isArray(tags) || tags.length === 0) {
    throw new Error(`${sourceLabel}: "tags" must be a non-empty array of strings`);
  }

  const normalizedTags = [];
  const seenTags = new Set();
  for (const rawTag of tags) {
    if (!isNonEmptyString(rawTag)) {
      throw new Error(`${sourceLabel}: each tag must be a non-empty string`);
    }
    const tag = rawTag.trim();
    const folded = tag.toLowerCase();
    if (seenTags.has(folded)) {
      throw new Error(`${sourceLabel}: duplicate tag "${tag}"`);
    }
    seenTags.add(folded);
    normalizedTags.push(tag);
  }

  const result = {
    title: title.trim(),
    slug: slug.trim(),
    date: date.trim(),
    author: author.trim(),
    summary: summary.trim(),
    tags: normalizedTags,
  };

  if (Object.hasOwn(input, "draft") && input.draft !== undefined) {
    if (typeof input.draft !== "boolean") {
      throw new Error(`${sourceLabel}: "draft" must be a boolean`);
    }
    result.draft = input.draft;
  }

  if (Object.hasOwn(input, "updated") && input.updated !== undefined) {
    if (!isNonEmptyString(input.updated) || !isValidISODate(input.updated.trim())) {
      throw new Error(`${sourceLabel}: "updated" must be a valid ISO-8601 date`);
    }
    const updated = input.updated.trim();
    if (compareISODates(updated, result.date) < 0) {
      throw new Error(`${sourceLabel}: "updated" cannot be earlier than "date"`);
    }
    result.updated = updated;
  }

  if (Object.hasOwn(input, "canonical") && input.canonical !== undefined) {
    if (!isNonEmptyString(input.canonical)) {
      throw new Error(`${sourceLabel}: "canonical" must be a non-empty URL string`);
    }
    const canonical = input.canonical.trim();
    let parsed;
    try {
      parsed = new URL(canonical);
    } catch {
      throw new Error(`${sourceLabel}: "canonical" must be a valid URL`);
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`${sourceLabel}: "canonical" must use http or https`);
    }
    result.canonical = canonical;
  }

  return result;
}

function stripFencedCodeBlocks(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let fence = null;

  for (const line of lines) {
    const match = /^\s*(`{3,}|~{3,})/.exec(line);
    if (match) {
      const marker = match[1];
      if (!fence) {
        fence = { char: marker[0], length: marker.length };
        continue;
      }
      if (marker[0] === fence.char && marker.length >= fence.length && line.trim() === marker) {
        fence = null;
        continue;
      }
    }
    if (!fence) {
      out.push(line);
    }
  }
  return out.join("\n");
}

function stripInlineCodeSpansInBlock(text) {
  let out = "";
  let i = 0;

  while (i < text.length) {
    if (text[i] !== "`") {
      out += text[i];
      i += 1;
      continue;
    }

    let openEnd = i;
    while (openEnd < text.length && text[openEnd] === "`") {
      openEnd += 1;
    }
    const tickCount = openEnd - i;

    let closeStart = -1;
    let j = openEnd;
    while (j < text.length) {
      if (text[j] !== "`") {
        j += 1;
        continue;
      }
      let runEnd = j;
      while (runEnd < text.length && text[runEnd] === "`") {
        runEnd += 1;
      }
      if (runEnd - j === tickCount) {
        closeStart = j;
        break;
      }
      j = runEnd;
    }

    if (closeStart !== -1) {
      i = closeStart + tickCount;
    } else {
      out += text.slice(i, openEnd);
      i = openEnd;
    }
  }

  return out;
}

function stripInlineCodeSpans(text) {
  // Scope inline code span matching to each paragraph so an unclosed backtick
  // cannot swallow the remainder of the post across blank lines.
  return text
    .split(/(\n[ \t]*\n)/)
    .map((part, idx) => (idx % 2 === 1 ? part : stripInlineCodeSpansInBlock(part)))
    .join("");
}

function stripInlineMarkdown(text) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__|\*|_)(.*?)\1/g, "$2")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugifyHeading(text) {
  const plain = stripInlineMarkdown(text).toLowerCase();
  const slug = plain
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "section";
}

export function extractHeadings(markdown) {
  const prose = stripFencedCodeBlocks(markdown);
  const headings = [];
  const usedIds = new Set();

  for (const line of prose.split("\n")) {
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const depth = match[1].length;
    const text = stripInlineMarkdown(match[2]);
    if (!text) continue;
    const baseId = slugifyHeading(text);
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    headings.push({ depth, text, id });
  }

  return headings;
}

export function extractInternalBlogLinks(markdown) {
  const prose = stripInlineCodeSpans(stripFencedCodeBlocks(markdown));
  const targets = new Set();
  const linkPattern = /\[[^\]]*\]\(\s*\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/?(?:[#?][^)\s]*)?)\s*(?:"[^"]*"|'[^']*')?\s*\)/g;

  for (const match of prose.matchAll(linkPattern)) {
    targets.add(match[1]);
  }

  return [...targets].sort();
}

export function countWords(markdown) {
  const prose = stripFencedCodeBlocks(markdown);
  const plain = prose
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__|\*|_)/g, "")
    .replace(/<[^>]+>/g, " ");

  const tokens = plain.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  return tokens ? tokens.length : 0;
}

export function estimateReadingTime(wordCount) {
  return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
}

export function makeExcerpt(summary, markdown, maxLength = 220) {
  const prose = stripFencedCodeBlocks(markdown);
  const paragraphs = prose
    .split(/\n{2,}/)
    .map(block => block.trim())
    .filter(block => block.length > 0 && !block.startsWith("#") && !block.startsWith(">") && !/^(?:[-*+]|\d+\.)\s/.test(block));

  const candidate = paragraphs.length > 0 ? stripInlineMarkdown(paragraphs[0]) : summary.trim();
  if (candidate.length <= maxLength) {
    return candidate;
  }

  const sliced = candidate.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trimEnd() + "…";
}

function compareStrings(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compileBlogIndex({ postsDir }) {
  const entries = fs
    .readdirSync(postsDir, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(".md"))
    .map(entry => entry.name)
    .sort(compareStrings);

  const seenSlugs = new Map();
  const parsedPosts = [];

  for (const fileName of entries) {
    const filePath = path.join(postsDir, fileName);
    const raw = fs.readFileSync(filePath, "utf8");
    const { data, body } = parseFrontmatter(raw, fileName);
    const frontmatter = validateFrontmatter(data, fileName);

    const prior = seenSlugs.get(frontmatter.slug);
    if (prior) {
      throw new Error(
        `duplicate slug "${frontmatter.slug}" found in "${prior}" and "${fileName}"`,
      );
    }
    seenSlugs.set(frontmatter.slug, fileName);

    parsedPosts.push({
      fileName,
      frontmatter,
      body,
    });
  }

  const published = parsedPosts.filter(post => !post.frontmatter.draft);
  const publishedSlugs = new Set(published.map(post => post.frontmatter.slug));

  const rawRecords = published.map(({ fileName, frontmatter, body }) => {
    const wordCount = countWords(body);
    const linksTo = extractInternalBlogLinks(body).filter(
      target => target !== frontmatter.slug && publishedSlugs.has(target),
    );

    const record = {
      title: frontmatter.title,
      slug: frontmatter.slug,
      url: `/blog/${frontmatter.slug}`,
      date: frontmatter.date,
      ...(frontmatter.updated ? { updated: frontmatter.updated } : {}),
      author: frontmatter.author,
      summary: frontmatter.summary,
      excerpt: makeExcerpt(frontmatter.summary, body),
      tags: frontmatter.tags,
      ...(frontmatter.canonical ? { canonical: frontmatter.canonical } : {}),
      wordCount,
      readingTimeMinutes: estimateReadingTime(wordCount),
      headings: extractHeadings(body),
      linksTo,
      backlinks: [],
      sourceFile: fileName,
    };

    return record;
  });

  rawRecords.sort((a, b) => {
    const delta = compareISODates(b.date, a.date);
    if (delta !== 0) return delta;
    return compareStrings(a.slug, b.slug);
  });

  const backlinksBySlug = new Map(rawRecords.map(post => [post.slug, new Set()]));
  for (const post of rawRecords) {
    for (const target of post.linksTo) {
      const targetSet = backlinksBySlug.get(target);
      if (targetSet) {
        targetSet.add(post.slug);
      }
    }
  }

  const backlinksMap = {};
  for (const post of [...rawRecords].sort((a, b) => compareStrings(a.slug, b.slug))) {
    const incoming = [...backlinksBySlug.get(post.slug)].sort(compareStrings);
    backlinksMap[post.slug] = incoming;
    post.backlinks = incoming;
  }

  const tagMap = new Map();
  for (const post of rawRecords) {
    for (const tag of post.tags) {
      const list = tagMap.get(tag) ?? [];
      list.push(post.slug);
      tagMap.set(tag, list);
    }
  }

  const tags = [...tagMap.entries()]
    .sort(([a], [b]) => compareStrings(a, b))
    .map(([tag, slugs]) => ({
      tag,
      count: slugs.length,
      slugs,
    }));

  const siteIndex = {
    version: 1,
    posts: rawRecords,
    tags,
    backlinks: backlinksMap,
  };

  const searchIndex = {
    version: 1,
    posts: rawRecords.map(({ sourceFile: _ignored, ...rest }) => rest),
    tags,
    backlinks: backlinksMap,
  };

  return { siteIndex, searchIndex };
}

export function writeBlogIndexes({
  postsDir = path.resolve("src/blog/posts"),
  dataOut = path.resolve("src/data/blog-index.json"),
  publicOut = path.resolve("public/blog/index.json"),
} = {}) {
  const { siteIndex, searchIndex } = compileBlogIndex({ postsDir });

  fs.mkdirSync(path.dirname(dataOut), { recursive: true });
  fs.writeFileSync(dataOut, JSON.stringify(siteIndex, null, 2) + "\n", "utf8");

  fs.mkdirSync(path.dirname(publicOut), { recursive: true });
  fs.writeFileSync(publicOut, JSON.stringify(searchIndex, null, 2) + "\n", "utf8");

  return { siteIndex, searchIndex };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { siteIndex } = writeBlogIndexes();
  console.log(
    `Built blog index: ${siteIndex.posts.length} published posts, ${siteIndex.tags.length} tags`,
  );
}
