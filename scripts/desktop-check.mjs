import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { unzipSync } from "fflate";

// Unique identifier, WebView profile and executable. No user projects or live instance.
const dir = fs.mkdtempSync(path.resolve("output/desktop-check-"));
const identifier = "io.github.joedragonxii.arche.smoke" + Date.now();
const root = path.join(process.env.LOCALAPPDATA, identifier);
const config = path.join(dir, "smoke.json");
fs.writeFileSync(
  config,
  JSON.stringify({ identifier, build: { beforeBuildCommand: null } }),
);
execFileSync(
  process.execPath,
  [
    "node_modules/@tauri-apps/cli/tauri.js",
    "build",
    "--no-bundle",
    "-c",
    config,
  ],
  { stdio: "inherit" },
);
const binary = "arche-desktop.exe";
const exe = path.join(dir, binary);
for (const file of [binary, "WebView2Loader.dll"]) {
  const source = path.resolve(
    process.env.CARGO_TARGET_DIR || "src-tauri/target",
    "release",
    file,
  );
  if (file === binary || fs.existsSync(source))
    fs.copyFileSync(source, path.join(dir, file));
}
const seed = path.join(dir, "双击 测试.arche");
const title = "启动验证";
const board = {
  schema: 1,
  uiVersion: "0.2.0",
  title,
  brief: "",
  width: 1440,
  height: 900,
  background: "#ffffff",
  layers: [],
  assets: {},
};
const initial = {
  format: "arche",
  version: 1,
  updated: 1,
  design: {
    schema: 2,
    id: "test",
    title,
    brief: "",
    pages: [{ id: "home", board }],
    activePageId: "home",
  },
};
fs.writeFileSync(seed, JSON.stringify(initial));
const saved = path.join(dir, "未命名设计.arche");
const backup = path.join(root, "recovery.arche");
let app, browser, page;
const errors = [];
async function until(condition, label) {
  for (let i = 0; i < 100; i++) {
    if (await condition()) return;
    await delay(100);
  }
  throw Error("Timeout: " + label);
}
const text = () => page.locator("body").innerText();
const button = (name) => page.getByRole("button", { name, exact: true });
const layers = () => page.locator(".st-paper [data-kind]").count();
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
async function start(...args) {
  const profile = fs.mkdtempSync(path.join(dir, "view-"));
  const port = path.join(profile, "EBWebView/DevToolsActivePort");
  app = spawn(exe, args, {
    windowsHide: true,
    env: {
      ...process.env,
      WEBVIEW2_USER_DATA_FOLDER: profile,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=0",
    },
  });
  await until(
    () => fs.existsSync(port) && fs.statSync(port).size > 5,
    "WebView2 startup",
  );
  browser = await chromium.connectOverCDP(
    "http://127.0.0.1:" + fs.readFileSync(port, "utf8").split(/\s/)[0],
  );
  await until(() => browser.contexts()[0]?.pages().length, "native page");
  page = browser.contexts()[0].pages()[0];
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.locator(".st-head").waitFor();
  assert.equal(new URL(page.url()).hostname, "tauri.localhost");
}
async function dialog(action) {
  execFileSync(
    "pwsh",
    [
      "-NoProfile",
      "-File",
      "scripts/desktop-dialog.ps1",
      "-AppPid",
      String(app.pid),
      "-Action",
      action,
      "-Sandbox",
      dir,
    ],
    { stdio: "inherit", timeout: 15000, windowsHide: true },
  );
  await delay(300);
}
async function launch(file) {
  const second = spawn(exe, [file], { windowsHide: true });
  const [code] = await once(second, "exit");
  assert.equal(code, 0);
  await delay(450);
}
async function drop(data) {
  await page.evaluate((data) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([data], "拖入.arche"));
    window.dispatchEvent(
      new DragEvent("drop", { dataTransfer: transfer, cancelable: true }),
    );
  }, data);
}
try {
  await start(seed);
  await button("打开页面 " + title).waitFor();
  await page.keyboard.press("Control+n");
  await button("打开页面 未命名设计").waitFor();
  await button("文字").click();
  await until(() => fs.existsSync(backup), "autosave");
  assert.equal(read(backup).design.pages[0].board.layers[0].kind, "text");
  await page.keyboard.press("Control+s");
  await dialog("cancel");
  assert.equal(fs.existsSync(saved), false);
  await dialog("close");
  await dialog("cancel");
  assert.equal(await layers(), 1);
  await page.keyboard.press("Control+s");
  await dialog("accept");
  await until(
    () => fs.existsSync(saved) && !fs.existsSync(backup),
    "native save",
  );
  const doc = read(saved);
  assert.equal(doc.version, 1);
  assert.equal(doc.design.pages[0].board.layers.length, 1);
  await page.keyboard.press("Control+n");
  await until(async () => (await layers()) === 0, "new canvas");
  await launch(saved);
  assert.equal(await layers(), 1);
  await page.keyboard.press("Control+s");
  await until(() => read(saved).updated !== doc.updated, "resave");
  assert.deepEqual(read(saved).design, doc.design);
  await page.keyboard.press("Control+o");
  await dialog("cancel");
  assert.equal(await layers(), 1);
  await page.screenshot({ path: path.join(dir, "native.png") });
  console.log(
    "PASS native new, cancel, close guard, atomic save, reopen, round trip",
  );
  const cdp = await browser.newBrowserCDPSession();
  await cdp.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: dir,
  });
  await button("导出").click();
  await button("下载 AI 任务包").click();
  const zip = path.join(dir, "未命名设计.zip");
  await until(() => fs.existsSync(zip), "AI package");
  const files = unzipSync(fs.readFileSync(zip));
  for (const name of [
    "preview.png",
    "preview.html",
    "TASK.md",
    "layout.json",
    "requirements.json",
    "interactions.json",
  ])
    assert.ok(files[name]?.length, name);
  assert.deepEqual(
    JSON.parse(new TextDecoder().decode(files["layout.json"])).layers,
    doc.design.pages[0].board.layers,
  );
  await button("关闭").click();
  console.log("PASS offline AI ZIP with HTML, PNG and layout");
  await drop("{");
  await until(
    async () => (await text()).includes("文件可能已损坏"),
    "invalid file rejection",
  );
  assert.equal(await layers(), 1);
  await drop(JSON.stringify({ ...initial, version: 99 }));
  await until(
    async () => (await text()).includes("不支持"),
    "version rejection",
  );
  assert.equal(await layers(), 1);
  await drop(JSON.stringify(initial));
  await until(
    () => fs.existsSync(backup) && read(backup).design.title === title,
    "drop as unsaved copy",
  );
  await page.keyboard.press("Control+n");
  await dialog("cancel");
  assert.equal(read(backup).design.title, title);
  await launch(saved);
  await dialog("discard");
  await until(async () => (await layers()) === 1, "second instance discard");
  await button("按钮").click();
  await until(
    () =>
      fs.existsSync(backup) &&
      read(backup).design.pages[0].board.layers.length === 2,
    "second autosave",
  );
  fs.writeFileSync(saved, "external change");
  await page.keyboard.press("Control+s");
  await until(
    async () =>
      (await text()).includes("另存为") && (await text()).includes("其他程序"),
    "external write conflict",
  );
  assert.equal(fs.readFileSync(saved, "utf8"), "external change");
  assert.equal(await layers(), 2);
  console.log(
    "PASS corrupt/version rejection, drop, dirty cancellation and external conflict",
  );
  app.kill();
  await once(app, "exit");
  await browser.close();
  await delay(500);
  await start();
  await page
    .getByRole("button", { name: /^恢复(项目|设计|副本|草稿)?$/ })
    .first()
    .click();
  await until(async () => (await layers()) === 2, "crash restore");
  await dialog("close");
  await dialog("discard");
  await until(() => app.exitCode !== null, "clean shutdown");
  assert.ok(!fs.existsSync(backup));
  assert.deepEqual(errors, []);
  console.log(
    "PASS forced termination, restart recovery and explicit discard",
    dir,
  );
} finally {
  if (app?.exitCode === null) app.kill();
  await browser?.close();
}
