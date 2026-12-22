// The engine promise stays the same in the browser, link previews and text guides.
export const headline = ["One database", "for documents,", "search and analytics."];
export const engineIntro = {
  title: headline.join(" "),
  description: "Store JSON by key, search by text or vector, and count events. Embed TreeDB in Go, Rust, or Python, or run it as a server.",
};
export const searchExample = {
  title: "Find documents by keyword and meaning",
  text: "A support request mentions a lost password. A full-text index finds articles that contain “password”. A vector index can also surface “Recover your account” if you supply embeddings for the articles and the request.",
  hybrid: "TreeDB combines the two rankings and fetches the top documents. The standard hybrid query accepts both searches together without a filter. For a category filter, use text alone or check the typed column requirements in the guide.",
};
