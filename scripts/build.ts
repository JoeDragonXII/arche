import fs from "node:fs";
const dir = "packages/ui/";
const { version } = JSON.parse(fs.readFileSync(dir + "package.json", "utf8"));
import definitions from "../packages/ui/components.json" with { type: "json" };

function writeIfChanged(file: string, content: string) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) return;
  fs.writeFileSync(file, content);
}

const components = definitions.map((c) => ({
  ...c,
  entries: {} as Record<string, string>,
  platforms: [] as string[],
}));
const reactApi: Record<string, unknown> = await import(
  "../packages/ui/dist/react/index.js"
);
const api = Object.keys(await import("../packages/ui/dist/vanilla/index.js"));
if (
  new Set(components.map((c) => c.name)).size !== components.length ||
  api.length !== components.length
)
  throw Error("索引组件数不匹配");
for (const c of components) {
  if (typeof reactApi[c.name] !== "function")
    throw Error(c.name + " 缺少 React 入口");
  if (!api.includes("create" + c.name)) throw Error(c.name + " 缺少原生入口");
  c.entries = {
    typescript: "@long/ui#create" + c.name,
    react: "@long/ui/react#" + c.name,
    vanilla: "@long/ui/vanilla#create" + c.name,
  };
  c.platforms = ["TypeScript", "React", "原生 JS"];
}
const catalog = {
  name: "@long/ui",
  version,
  stylesheet: "@long/ui/styles.css",
  themes: ["default", "lumina", "dashboard", "nebula"],
  components,
};
const json = JSON.stringify(catalog, null, 2) + "\n";
writeIfChanged(dir + "dist/catalog.json", json);
writeIfChanged("catalog.json", json);
const css = [
  "tokens/base.css",
  "themes/index.css",
  "core/styles.css",
  "core/surface.css",
  "core/light.css",
  "core/nebula/styles.css",
  "core/maps/styles.css",
  "core/data.css",
  "core/media.css",
  "core/seat.css",
]
  .map((name) => fs.readFileSync(dir + name, "utf8"))
  .join("\n");
writeIfChanged(dir + "dist/styles.css", css);
