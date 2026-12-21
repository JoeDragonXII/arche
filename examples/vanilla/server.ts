import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const textTypes: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
};
const binaryTypes: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
};

export function serve(root: string, port: number) {
  const base = path.resolve(root);
  return createServer(async (req, res) => {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    let pathname: string;
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    try {
      const file = path.resolve(
        base,
        "." + (pathname === "/" ? "/index.html" : pathname),
      );
      if (!file.startsWith(base + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      const ext = path.extname(file).toLowerCase();
      const type = textTypes[ext] ?? binaryTypes[ext];
      if (!type) {
        res.writeHead(404).end();
        return;
      }
      const data = await readFile(file);
      res.writeHead(200, {
        "Content-Type": type,
        "Content-Length": String(data.byteLength),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(method === "HEAD" ? undefined : data);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(port, "127.0.0.1");
}

export function urlFor(server: ReturnType<typeof serve>) {
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("No local server address");
  return "http://127.0.0.1:" + address.port;
}

if (import.meta.main) {
  serve("public", 5190);
  console.log("http://127.0.0.1:5190");
}
