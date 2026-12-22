import { build } from "vite";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const demo = process.argv.includes("--demo");
const entry = demo ? "main.tsx" : "studio/viewer-entry.tsx";
const result = await build({
  configFile: false,
  logLevel: "error",
  publicDir: false,
  esbuild: { jsx: "automatic" },
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    write: false,
    cssCodeSplit: false,
    target: "es2022",
    lib: {
      entry: resolve("apps/gallery/src", entry),
      name: "LongUIViewer",
      formats: ["iife"],
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
if ("on" in result) throw Error("Unexpected watcher");
const outputs = (Array.isArray(result) ? result : [result]).flatMap(
  (bundle) => bundle.output,
);
let js = "",
  css = "";
for (const asset of outputs) {
  if (asset.type === "chunk") js += asset.code;
  else if (asset.fileName.endsWith(".css")) css += asset.source;
  else
    throw Error("Offline viewer has an external dependency " + asset.fileName);
}
if (!js || !css) throw Error("Missing viewer assets");
const require = createRequire(import.meta.url);
const reactRequire = createRequire(require.resolve("react-dom"));
const licenses = [
  "packages/ui/NOTICES.md",
  "node_modules/react/LICENSE",
  "node_modules/react-dom/LICENSE",
  reactRequire.resolve("scheduler/LICENSE"),
  "node_modules/lucide-react/LICENSE",
];
if (demo)
  licenses.push(
    "node_modules/react-moveable/LICENSE",
    "node_modules/fflate/LICENSE",
    "node_modules/html-to-image/LICENSE",
    "node_modules/zod/LICENSE",
  );
const notices = (
  await Promise.all(licenses.map(async (file) => readFile(file, "utf8")))
).join("\n\n");

async function demoStart() {
  const root = "apps/gallery/public/";
  const [logo, entries] = await Promise.all([
    readFile(root + "logo.svg", "base64"),
    readdir(root + "previews"),
  ]);
  const valid = entries.filter((file) => /^[a-z0-9-]+\.webp$/.test(file)).sort();
  const decoded = await Promise.all(
    valid.map(async (file) => [
      file.slice(0, -5),
      "data:image/webp;base64," + (await readFile(root + "previews/" + file, "base64")),
    ] as const),
  );
  const files: Record<string, string> = {
    logo: "data:image/svg+xml;base64," + logo,
    ...Object.fromEntries(decoded),
  };
  return (
    '<div id="root"></div><script id="long-demo-assets" type="application/json">' +
    JSON.stringify(files) +
    '</script><script>if(!location.hash)location.hash="studio"</script>'
  );
}
const html = [
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
  "<title>太初 · Archē · " +
    (demo ? "Studio" : "交互样稿") +
    '</title><link rel="icon" href="data:,">',
  "<style>body{margin:0}" + css.replace(/<\/style/gi, "<\\/style") + "</style>",
  "</head><body>",
  demo
    ? await demoStart()
    : '<div id="viewer"></div><script type="application/json" id="design-data">@@LONG_UI_DOC@@</script>',
  "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>",
  "<!--\n" + notices.replaceAll("-->", "-- >") + "\n--></body></html>",
].join("\n");
await mkdir("output/studio", { recursive: true });
const destination = demo
  ? "output/Arche.html"
  : "output/studio/viewer.txt";
const prev = await readFile(destination, "utf8").catch(() => "");
if (prev !== html) await writeFile(destination, html);
console.log(
  destination + ", " + Math.ceil(Buffer.byteLength(html) / 1024) + " KiB",
);
