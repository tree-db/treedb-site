import type { BlogHeading } from "./schema";

export interface RenderedMarkdown {
  html: string;
  headings: BlogHeading[];
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function stripFrontmatter(raw: string): string {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return normalized;
  }

  const endMarker = "\n---";
  let searchFrom = 4;
  while (searchFrom < normalized.length) {
    const idx = normalized.indexOf(endMarker, searchFrom);
    if (idx === -1) break;
    const after = normalized[idx + endMarker.length];
    if (after === "\n" || after === undefined) {
      return normalized.slice(idx + endMarker.length).replace(/^\n/, "");
    }
    searchFrom = idx + 1;
  }

  return normalized;
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__|\*|_)(.*?)\1/g, "$2")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugifyHeading(text: string): string {
  const plain = stripInlineMarkdown(text).toLowerCase();
  const slug = plain
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "section";
}

export function sanitizeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("../")
  ) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (/^mailto:/i.test(trimmed)) {
    return trimmed;
  }

  // Reject unknown or dangerous schemes (javascript:, data:, vbscript:, etc.)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return null;
  }

  return trimmed;
}

function parseLinkTarget(rawTarget: string): { url: string; title?: string } {
  const trimmed = rawTarget.trim();
  const match = /^(\S+)(?:\s+(?:"([^"]*)"|'([^']*)'))?$/.exec(trimmed);
  if (!match) {
    return { url: trimmed };
  }
  return {
    url: match[1],
    title: match[2] ?? match[3],
  };
}

function renderInlineFormatted(raw: string): string {
  // Store protected tokens (inline code, links, images) so subsequent passes
  // never touch their contents or double-escape HTML.
  const tokens: string[] = [];
  const stash = (html: string): string => {
    const id = tokens.length;
    tokens.push(html);
    return `\u0000TOK${id}\u0000`;
  };

  // 1. Protect inline code spans using backtick-run length tracking.
  let out = "";
  let i = 0;
  while (i < raw.length) {
    if (raw[i] !== "`") {
      out += raw[i];
      i += 1;
      continue;
    }

    let openEnd = i;
    while (openEnd < raw.length && raw[openEnd] === "`") {
      openEnd += 1;
    }
    const tickCount = openEnd - i;

    let closeStart = -1;
    let j = openEnd;
    while (j < raw.length) {
      if (raw[j] !== "`") {
        j += 1;
        continue;
      }
      let runEnd = j;
      while (runEnd < raw.length && raw[runEnd] === "`") {
        runEnd += 1;
      }
      if (runEnd - j === tickCount) {
        closeStart = j;
        break;
      }
      j = runEnd;
    }

    if (closeStart !== -1) {
      let content = raw.slice(openEnd, closeStart);
      if (
        content.length >= 2 &&
        content.startsWith(" ") &&
        content.endsWith(" ") &&
        content.trim().length > 0
      ) {
        content = content.slice(1, -1);
      }
      out += stash(`<code>${escapeHtml(content)}</code>`);
      i = closeStart + tickCount;
    } else {
      out += raw.slice(i, openEnd);
      i = openEnd;
    }
  }

  // 2. Parse images and links BEFORE HTML-escaping so quoted titles ("..." / '...')
  // match cleanly; escape every emitted attribute and text value individually.
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, altText: string, rawTarget: string) => {
    const { url, title } = parseLinkTarget(rawTarget);
    const safe = sanitizeUrl(url);
    if (!safe) {
      return altText;
    }
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
    return stash(`<img src="${escapeHtml(safe)}" alt="${escapeHtml(altText)}"${titleAttr}>`);
  });

  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, rawTarget: string) => {
    const { url, title } = parseLinkTarget(rawTarget);
    const safe = sanitizeUrl(url);
    if (!safe) {
      return label;
    }
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
    const renderedLabel = escapeHtml(label)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/__([^_]+)__/g, "<strong>$1</strong>")
      .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>")
      .replace(/(?<![A-Za-z0-9_])_([^_]+)_(?![A-Za-z0-9_])/g, "<em>$1</em>");
    return stash(`<a href="${escapeHtml(safe)}"${titleAttr}>${renderedLabel}</a>`);
  });

  // 3. Escape all remaining raw HTML before generating safe markup.
  out = escapeHtml(out);

  // 4. Bold and italic
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  out = out.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>");
  out = out.replace(/(?<![A-Za-z0-9_])_([^_]+)_(?![A-Za-z0-9_])/g, "<em>$1</em>");

  // 6. Restore stashed HTML tokens (iteratively in case of nested tokens such as code inside links).
  let prev = "";
  while (out !== prev) {
    prev = out;
    out = out.replace(/\u0000TOK(\d+)\u0000/g, (_match, indexStr: string) => tokens[Number(indexStr)] ?? "");
  }

  return out;
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = "";
  let inCodeTicks = 0;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === "\\" && i + 1 < trimmed.length && trimmed[i + 1] === "|" && inCodeTicks === 0) {
      current += "|";
      i += 1;
      continue;
    }
    if (ch === "`") {
      let runEnd = i;
      while (runEnd < trimmed.length && trimmed[runEnd] === "`") {
        runEnd += 1;
      }
      const runLen = runEnd - i;
      if (inCodeTicks === 0) {
        inCodeTicks = runLen;
      } else if (runLen === inCodeTicks) {
        inCodeTicks = 0;
      }
      current += trimmed.slice(i, runEnd);
      i = runEnd - 1;
      continue;
    }
    if (ch === "|" && inCodeTicks === 0) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(line: string): Array<"left" | "center" | "right"> | null {
  if (!line.includes("|")) return null;
  const rawCells = splitTableRow(line);
  if (rawCells.length === 0) return null;
  const aligns: Array<"left" | "center" | "right"> = [];
  for (const cell of rawCells) {
    const match = /^(:?)-{3,}(:?)$/.exec(cell);
    if (!match) return null;
    if (match[1] === ":" && match[2] === ":") {
      aligns.push("center");
    } else if (match[2] === ":") {
      aligns.push("right");
    } else {
      aligns.push("left");
    }
  }
  return aligns;
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false;
  const headerLine = lines[index];
  if (!headerLine.includes("|")) return false;
  const aligns = parseTableAlignments(lines[index + 1]);
  if (!aligns) return false;
  return splitTableRow(headerLine).length === aligns.length;
}

export function renderMarkdown(markdown: string): RenderedMarkdown {
  return renderMarkdownBlocks(markdown, new Set<string>(), "");
}

function renderMarkdownBlocks(
  markdown: string,
  usedIds: Set<string>,
  idPrefix: string,
): RenderedMarkdown {
  const lines = stripFrontmatter(markdown).split("\n");
  const blocks: string[] = [];
  const headings: BlogHeading[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Blank lines separate blocks.
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    // Fenced code blocks (``` or ~~~) with length tracking.
    const fenceMatch = /^(\s*)(`{3,}|~{3,})(.*)$/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[2];
      const fenceChar = marker[0];
      const fenceLength = marker.length;
      const rawLang = fenceMatch[3].trim().split(/\s+/)[0] ?? "";
      const safeLang = /^[A-Za-z0-9_-]+$/.test(rawLang) ? rawLang : "";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const closeMatch = /^\s*(`{3,}|~{3,})\s*$/.exec(lines[i]);
        if (
          closeMatch &&
          closeMatch[1][0] === fenceChar &&
          closeMatch[1].length >= fenceLength
        ) {
          i += 1;
          break;
        }
        codeLines.push(lines[i]);
        i += 1;
      }
      const classAttr = safeLang ? ` class="language-${safeLang}"` : "";
      blocks.push(`<pre><code${classAttr}>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    // ATX headings (# through ######) with deduplicated IDs matching build-index.mjs.
    const headingMatch = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (headingMatch) {
      const depth = headingMatch[1].length;
      const rawText = headingMatch[2];
      const plainText = stripInlineMarkdown(rawText);
      if (plainText) {
        const baseId = `${idPrefix}${slugifyHeading(plainText)}`;
        let id = baseId;
        let suffix = 2;
        while (usedIds.has(id)) {
          id = `${baseId}-${suffix}`;
          suffix += 1;
        }
        usedIds.add(id);
        headings.push({ depth, text: plainText, id });
        blocks.push(`<h${depth} id="${escapeHtml(id)}">${renderInlineFormatted(rawText)}</h${depth}>`);
      }
      i += 1;
      continue;
    }

    // Horizontal rule.
    if (/^\s*(?:-\s*){3,}$|^\s*(?:\*\s*){3,}$|^\s*(?:_\s*){3,}$/.test(line)) {
      blocks.push("<hr>");
      i += 1;
      continue;
    }

    // Blockquotes.
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      const inner = quoteLines.join("\n").trim();
      if (inner) {
        const quotePrefix = idPrefix ? `${idPrefix}quote-` : "quote-";
        const innerRendered = renderMarkdownBlocks(inner, usedIds, quotePrefix).html;
        blocks.push(`<blockquote>${innerRendered}</blockquote>`);
      }
      continue;
    }

    // Unordered list.
    const ulMatch = /^\s*[-*+]\s+(.*)$/.exec(line);
    if (ulMatch) {
      const items: string[] = [];
      while (i < lines.length) {
        const itemMatch = /^\s*[-*+]\s+(.*)$/.exec(lines[i]);
        if (!itemMatch) break;
        items.push(`<li>${renderInlineFormatted(itemMatch[1])}</li>`);
        i += 1;
      }
      blocks.push(`<ul>\n${items.join("\n")}\n</ul>`);
      continue;
    }

    // Ordered list.
    const olMatch = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (olMatch) {
      const items: string[] = [];
      while (i < lines.length) {
        const itemMatch = /^\s*\d+\.\s+(.*)$/.exec(lines[i]);
        if (!itemMatch) break;
        items.push(`<li>${renderInlineFormatted(itemMatch[1])}</li>`);
        i += 1;
      }
      blocks.push(`<ol>\n${items.join("\n")}\n</ol>`);
      continue;
    }

    // GFM pipe tables (header row + delimiter row + body rows).
    if (isTableStart(lines, i)) {
      const headers = splitTableRow(lines[i]);
      const aligns = parseTableAlignments(lines[i + 1])!;
      const alignClass = (colIdx: number): string => {
        const align = aligns[colIdx] ?? "left";
        return align === "left" ? "" : ` class="blog-align-${align}"`;
      };
      const theadCells = headers
        .map((cell, colIdx) => `<th scope="col"${alignClass(colIdx)}>${renderInlineFormatted(cell)}</th>`)
        .join("");
      i += 2;
      const bodyRows: string[] = [];
      while (i < lines.length && lines[i].trim() !== "" && lines[i].includes("|")) {
        const rowCells = splitTableRow(lines[i]);
        const tds = aligns
          .map((_align, colIdx) => `<td${alignClass(colIdx)}>${renderInlineFormatted(rowCells[colIdx] ?? "")}</td>`)
          .join("");
        bodyRows.push(`<tr>${tds}</tr>`);
        i += 1;
      }
      const tbody = bodyRows.length > 0 ? `\n<tbody>\n${bodyRows.join("\n")}\n</tbody>` : "";
      blocks.push(
        `<div class="table-wrap">\n<table class="blog-table">\n<thead><tr>${theadCells}</tr></thead>${tbody}\n</table>\n</div>`,
      );
      continue;
    }

    // Paragraph: gather consecutive non-blank, non-block lines.
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      if (
        cur.trim() === "" ||
        /^\s*(`{3,}|~{3,})/.test(cur) ||
        /^#{1,6}\s+/.test(cur) ||
        /^\s*>\s?/.test(cur) ||
        /^\s*[-*+]\s+/.test(cur) ||
        /^\s*\d+\.\s+/.test(cur) ||
        /^\s*(?:-\s*){3,}$|^\s*(?:\*\s*){3,}$|^\s*(?:_\s*){3,}$/.test(cur) ||
        isTableStart(lines, i)
      ) {
        break;
      }
      paraLines.push(cur.trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push(`<p>${renderInlineFormatted(paraLines.join(" "))}</p>`);
    } else {
      i += 1;
    }
  }

  return {
    html: blocks.join("\n\n"),
    headings,
  };
}
