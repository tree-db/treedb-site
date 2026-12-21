import type { APIRoute } from "astro";
import blogIndex from "../../data/blog-index.json";
import type { BlogIndex } from "../../blog/schema";

const SITE_ORIGIN = "https://treedb.dev";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function toRfc822Date(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(Date.UTC(2026, 0, 1)).toUTCString();
  }
  return parsed.toUTCString();
}

export const GET: APIRoute = () => {
  const index = blogIndex as BlogIndex;
  const posts = index.posts;
  const lastBuild = posts.length > 0 ? toRfc822Date(posts[0].updated ?? posts[0].date) : null;

  const itemsXml = posts
    .map(post => {
      const link = `${SITE_ORIGIN}/blog/${post.slug}`;
      const pubDate = toRfc822Date(post.date);
      const categories = post.tags
        .map(tag => `      <category>${escapeXml(tag)}</category>`)
        .join("\n");
      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
        `      <description>${escapeXml(post.summary)}</description>`,
        categories,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>TreeDB Engineering Blog</title>",
    `    <link>${SITE_ORIGIN}/blog</link>`,
    "    <description>Engineering notes on TreeDB storage, snapshot publishing, WebAssembly, and static search indexing.</description>",
    "    <language>en</language>",
    `    <atom:link href="${SITE_ORIGIN}/blog/rss.xml" rel="self" type="application/rss+xml"/>`,
    ...(lastBuild ? [`    <lastBuildDate>${escapeXml(lastBuild)}</lastBuildDate>`] : []),
    itemsXml,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
    },
  });
};
