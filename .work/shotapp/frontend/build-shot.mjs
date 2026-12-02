/**
 * 截圖用打包腳本（不屬於交付物）：用 esbuild 取代 vite/rollup，
 * 產出 dist/app.js + dist/app.css + dist/index.html。
 */
import { build } from "esbuild";
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from "node:fs";

mkdirSync("dist", { recursive: true });

await build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  format: "esm",
  jsx: "automatic",
  outfile: "dist/app.js",
  loader: { ".tsx": "tsx", ".ts": "ts", ".css": "css" },
  define: {
    "import.meta.env.VITE_API_BASE_URL": '"http://127.0.0.1:8787"',
    "import.meta.env.PROD": "true",
    "process.env.NODE_ENV": '"production"',
  },
  minify: false,
  sourcemap: false,
  logLevel: "info",
});

if (existsSync("dist/app.css")) {
  console.log("css emitted");
} else {
  // 若 CSS 未自動產生，單獨處理
  await build({
    entryPoints: ["src/index.css"],
    bundle: true,
    outfile: "dist/app.css",
    loader: { ".css": "css" },
  });
}

writeFileSync(
  "dist/index.html",
  `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>JobsComing · AI 求職管家</title>
    <link rel="stylesheet" href="/app.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/app.js"></script>
  </body>
</html>
`,
);
console.log("dist ready");
