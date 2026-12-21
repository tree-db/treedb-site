export interface BlogFrontmatter {
  title: string;
  slug: string;
  date: string;
  author: string;
  summary: string;
  tags: string[];
  draft?: boolean;
  updated?: string;
  canonical?: string;
}

export interface BlogHeading {
  depth: number;
  text: string;
  id: string;
}

export interface BlogPostRecord {
  title: string;
  slug: string;
  url: string;
  date: string;
  updated?: string;
  author: string;
  summary: string;
  excerpt: string;
  tags: string[];
  canonical?: string;
  wordCount: number;
  readingTimeMinutes: number;
  headings: BlogHeading[];
  linksTo: string[];
  backlinks: string[];
  sourceFile?: string;
}

export interface BlogTagSummary {
  tag: string;
  count: number;
  slugs: string[];
}

export interface BlogIndex {
  version: 1;
  posts: BlogPostRecord[];
  tags: BlogTagSummary[];
  backlinks: Record<string, string[]>;
}

export const REQUIRED_FRONTMATTER_KEYS = [
  "title",
  "slug",
  "date",
  "author",
  "summary",
  "tags",
] as const;

export const OPTIONAL_FRONTMATTER_KEYS = [
  "draft",
  "updated",
  "canonical",
] as const;

export const ALLOWED_FRONTMATTER_KEYS = new Set<string>([
  ...REQUIRED_FRONTMATTER_KEYS,
  ...OPTIONAL_FRONTMATTER_KEYS,
]);

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|([+-])(\d{2}):(\d{2})))?$/;

export function isValidISODate(value: string): boolean {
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

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function validateFrontmatter(
  input: Record<string, unknown>,
  sourceLabel = "<unknown>",
): BlogFrontmatter {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error(`${sourceLabel}: frontmatter must be an object`);
  }

  for (const key of Object.keys(input)) {
    if (!ALLOWED_FRONTMATTER_KEYS.has(key)) {
      throw new Error(`${sourceLabel}: unknown frontmatter field "${key}"`);
    }
  }

  for (const key of REQUIRED_FRONTMATTER_KEYS) {
    if (!(key in input)) {
      throw new Error(`${sourceLabel}: missing required frontmatter field "${key}"`);
    }
  }

  const title = input.title;
  const slug = input.slug;
  const date = input.date;
  const author = input.author;
  const summary = input.summary;
  const tags = input.tags;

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
  const normalizedTags: string[] = [];
  const seenTags = new Set<string>();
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

  const result: BlogFrontmatter = {
    title: title.trim(),
    slug: slug.trim(),
    date: date.trim(),
    author: author.trim(),
    summary: summary.trim(),
    tags: normalizedTags,
  };

  if ("draft" in input && input.draft !== undefined) {
    if (typeof input.draft !== "boolean") {
      throw new Error(`${sourceLabel}: "draft" must be a boolean`);
    }
    result.draft = input.draft;
  }

  if ("updated" in input && input.updated !== undefined) {
    if (!isNonEmptyString(input.updated) || !isValidISODate(input.updated.trim())) {
      throw new Error(`${sourceLabel}: "updated" must be a valid ISO-8601 date`);
    }
    const updated = input.updated.trim();
    if (Date.parse(updated) < Date.parse(result.date)) {
      throw new Error(`${sourceLabel}: "updated" cannot be earlier than "date"`);
    }
    result.updated = updated;
  }

  if ("canonical" in input && input.canonical !== undefined) {
    if (!isNonEmptyString(input.canonical)) {
      throw new Error(`${sourceLabel}: "canonical" must be a non-empty URL string`);
    }
    const canonical = input.canonical.trim();
    let parsed: URL;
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
