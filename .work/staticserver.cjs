const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = process.argv[2] || "dist";
const PORT = Number(process.argv[3] || 5173);
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8" };
http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  let file = path.join(ROOT, decodeURIComponent(url));
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, "index.html");
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, "127.0.0.1", () => console.log(`static ${ROOT} on http://127.0.0.1:${PORT}`));
