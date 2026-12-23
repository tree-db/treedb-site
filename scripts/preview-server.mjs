import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

export const dist = resolve(process.env.SITE_DIST ?? fileURLToPath(new URL("../dist/", import.meta.url)));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

export const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const route = extname(pathname) ? pathname : `${pathname.replace(/\/$/, "")}/index.html`;
    const path = resolve(dist, "." + route);
    if (!path.startsWith(dist + sep)) throw new Error("Path outside dist");
    const content = await readFile(path);
    const headers = { "Content-Type": mime[extname(path)] ?? "application/octet-stream" };
    if (pathname.endsWith(".wasm.br")) {
      headers["Content-Type"] = "application/wasm";
      headers["Content-Encoding"] = "br";
      headers["Vary"] = "Accept-Encoding";
    }
    response.writeHead(200, headers).end(content);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

export async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch (error) {
    if (process.env.CI || !String(error).includes("Executable doesn't exist")) throw error;
    return chromium.launch({ channel: "chrome" });
  }
}
