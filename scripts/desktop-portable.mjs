import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";

const conf = JSON.parse(fs.readFileSync("src-tauri/tauri.conf.json", "utf8"));
const version = conf.version;
const product = conf.productName || "Arche";
const targetDir = path.resolve(
  process.env.CARGO_TARGET_DIR || "src-tauri/target",
  "release",
);
const exePath = path.join(targetDir, "arche-desktop.exe");
const loaderPath = path.join(targetDir, "WebView2Loader.dll");
const installerName = `${product}_${version}_x64-setup.exe`;
const installerPath = path.join(targetDir, "bundle", "nsis", installerName);

for (const req of [exePath, loaderPath, installerPath]) {
  if (!fs.existsSync(req)) throw Error(`Missing build artifact: ${req}`);
}

// The isolated WebView smoke build shares Cargo's release output directory.
// Tauri restores the executable after NSIS finishes, so mtime cannot identify it.
const executable = fs.readFileSync(exePath);
if (
  executable.includes(conf.identifier + ".smoke") ||
  !executable.includes(conf.identifier)
) {
  throw Error("Unexpected app identifier or test binary. Run pnpm desktop before packaging.");
}

const outDir = path.resolve(
  process.argv[2] || `output/release-v${version}-rc.1`,
);
fs.mkdirSync(outDir, { recursive: true });

const readme = [
  `太初 · Archē v${version} (Windows x64 免安装便携版)`,
  "",
  "使用说明：",
  "1. 解压本压缩包到任意本地目录，保持 Arche.exe 与 WebView2Loader.dll 在同一目录。",
  "2. 双击 Arche.exe 即可离线运行（需要 Windows 10/11 系统自带的 Microsoft Edge WebView2 运行时）。",
  "3. 如目标机器无 WebView2 且需完全断网安装，请改用安装包 " + installerName + "。",
  "4. 本地最近项目与异常恢复副本保存在 %LOCALAPPDATA%\\io.github.joedragonxii.arche。",
  "5. 设计项目保存为 .arche 文件；如需文件双击关联，请使用安装包版本。",
  "",
  "License: MIT (see LICENSE)",
  "",
].join("\r\n");

const root = `${product}_${version}_portable`;
const portableName = `${root}.zip`;
const portablePath = path.join(outDir, portableName);
const archive = zipSync(
  {
    [`${root}/Arche.exe`]: executable,
    [`${root}/WebView2Loader.dll`]: fs.readFileSync(loaderPath),
    [`${root}/LICENSE`]: fs.readFileSync("LICENSE"),
    [`${root}/README.txt`]: Buffer.from(readme, "utf8"),
  },
  { level: 6 },
);
fs.writeFileSync(portablePath, archive);

const copiedInstaller = path.join(outDir, installerName);
fs.copyFileSync(installerPath, copiedInstaller);

function sha256(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

const artifacts = [installerName, portableName];
const sums =
  artifacts
    .map((name) => `${sha256(path.join(outDir, name))}  ${name}`)
    .join("\n") + "\n";
const sumsPath = path.join(outDir, "SHA256SUMS.txt");
fs.writeFileSync(sumsPath, sums, "utf8");

console.log(`RC artifacts written to ${outDir}:`);
for (const name of artifacts) {
  const full = path.join(outDir, name);
  const mb = (fs.statSync(full).size / (1024 * 1024)).toFixed(2);
  console.log(`  ${name} (${mb} MiB)`);
}
console.log(sums.trim());
