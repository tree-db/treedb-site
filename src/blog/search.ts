import type { BlogPostRecord } from "./schema";

export interface BlogFilterOptions {
  query?: string;
  tag?: string | null;
  tags?: readonly string[];
}

export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

export function tokenizeQuery(query: string): string[] {
  const normalized = normalizeQuery(query);
  if (!normalized) return [];
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const part of normalized.split(" ")) {
    if (part && !seen.has(part)) {
      seen.add(part);
      tokens.push(part);
    }
  }
  return tokens;
}

export function scorePost(
  post: BlogPostRecord,
  tokens: readonly string[],
  normalizedQuery: string,
): number {
  if (tokens.length === 0) return 1;

  const title = post.title.toLowerCase();
  const slug = post.slug.toLowerCase();
  const summary = post.summary.toLowerCase();
  const excerpt = post.excerpt.toLowerCase();
  const author = post.author.toLowerCase();
  const tags = post.tags.map(t => t.toLowerCase());
  const headings = post.headings.map(h => h.text.toLowerCase()).join(" ");
  const haystack = `${title} ${slug} ${summary} ${excerpt} ${author} ${tags.join(" ")} ${headings}`;

  // Require all query terms to appear somewhere in the post record (AND semantics).
  for (const token of tokens) {
    if (!haystack.includes(token)) {
      return 0;
    }
  }

  let score = 0;

  if (normalizedQuery.length > 0) {
    if (title.includes(normalizedQuery)) score += 100;
    if (summary.includes(normalizedQuery)) score += 40;
    if (headings.includes(normalizedQuery)) score += 20;
    if (excerpt.includes(normalizedQuery)) score += 15;
  }

  for (const token of tokens) {
    if (tags.includes(token)) {
      score += 35;
    } else if (tags.some(t => t.includes(token))) {
      score += 20;
    }
    if (title.includes(token)) score += 25;
    if (slug.includes(token)) score += 15;
    if (summary.includes(token)) score += 12;
    if (headings.includes(token)) score += 10;
    if (author.includes(token)) score += 6;
    if (excerpt.includes(token)) score += 5;
  }

  return score;
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function filterAndRankPosts(
  posts: readonly BlogPostRecord[],
  options: BlogFilterOptions = {},
): BlogPostRecord[] {
  const requiredTags = new Set<string>();
  if (options.tag && options.tag.trim()) {
    requiredTags.add(options.tag.trim().toLowerCase());
  }
  if (options.tags) {
    for (const rawTag of options.tags) {
      if (rawTag && rawTag.trim()) {
        requiredTags.add(rawTag.trim().toLowerCase());
      }
    }
  }

  const normalizedQuery = normalizeQuery(options.query ?? "");
  const tokens = tokenizeQuery(normalizedQuery);

  const matched: { post: BlogPostRecord; score: number }[] = [];
  for (const post of posts) {
    if (requiredTags.size > 0) {
      const postTags = new Set(post.tags.map(t => t.toLowerCase()));
      let hasAllTags = true;
      for (const req of requiredTags) {
        if (!postTags.has(req)) {
          hasAllTags = false;
          break;
        }
      }
      if (!hasAllTags) continue;
    }

    const score = scorePost(post, tokens, normalizedQuery);
    if (score <= 0) continue;
    matched.push({ post, score });
  }

  if (tokens.length === 0) {
    return matched.map(entry => entry.post);
  }

  matched.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const dateDelta = Date.parse(b.post.date) - Date.parse(a.post.date);
    if (dateDelta !== 0) return dateDelta;
    return compareStrings(a.post.slug, b.post.slug);
  });

  return matched.map(entry => entry.post);
}
