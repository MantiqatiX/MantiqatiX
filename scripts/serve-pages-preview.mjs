import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");
const basePath = "/mantiqatiX/";
const port = Number(process.env.P6_PREVIEW_PORT || 4173);
const host = "127.0.0.1";

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function send(res, status, body = "") {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, "Method Not Allowed");
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    return send(res, 400, "Bad Request");
  }

  if (!pathname.startsWith(basePath)) {
    return send(res, 404, "Not Found");
  }

  const relativePath = pathname.slice(basePath.length);
  const target = path.resolve(root, relativePath || "index.html");
  const relative = path.relative(root, target);
  if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
    return send(res, 403, "Forbidden");
  }

  try {
    let stat = await fs.stat(target);
    let filePath = target;
    if (stat.isDirectory()) {
      filePath = path.join(target, "index.html");
      stat = await fs.stat(filePath);
    }
    if (!stat.isFile()) return send(res, 404, "Not Found");

    const contentType = contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    return res.end(await fs.readFile(filePath));
  } catch (error) {
    if (error && typeof error === "object" && "code" in error &&
        (error.code === "ENOENT" || error.code === "ENOTDIR")) {
      return send(res, 404, "Not Found");
    }
    console.error("P6_PREVIEW_FILE_ERROR", String(error));
    return send(res, 500, "Internal Server Error");
  }
});

server.listen(port, host, () => {
  console.log(`P6 Pages preview listening at http://${host}:${port}${basePath}`);
});
