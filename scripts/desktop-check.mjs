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
const externalRequests = [];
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
const idle = () => page.locator(".dt-bar:not([data-busy='true'])").waitFor();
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
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
  });
  page.on("request", (req) => {
    const url = req.url();
    if (
      !url.startsWith("http://tauri.localhost/") &&
      !url.startsWith("http://ipc.localhost/") &&
      !url.startsWith("data:") &&
      !url.startsWith("blob:")
    ) {
      externalRequests.push(url);
    }
  });
  await page.locator(".dt-bar").waitFor();
  assert.equal(new URL(page.url()).hostname, "tauri.localhost");
}
async function stop() {
  if (app?.exitCode === null) {
    app.kill();
    await once(app, "exit");
  }
  await browser?.close();
  app = null;
  browser = null;
  page = null;
  await delay(300);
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
async function drop(data, name = "拖入.arche") {
  await page.evaluate(
    ([payload, fileName]) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([payload], fileName));
      window.dispatchEvent(
        new DragEvent("drop", { dataTransfer: transfer, cancelable: true }),
      );
    },
    [data, name],
  );
}
try {
  // 1. Clean first-run launch shows Welcome home with empty state and closes cleanly
  await start();
  const welcome = page.locator(".dt-welcome");
  await welcome.waitFor({ state: "visible" });
  await page
    .locator(".dt-empty-recent[data-state='empty']")
    .waitFor({ state: "visible" });
  await page.screenshot({ path: path.join(dir, "01-native-welcome-empty.png") });
  await page.keyboard.press("Tab");
  assert.ok(await page.evaluate(() => !!document.activeElement.closest(".dt-welcome")));
  await welcome.getByRole("button", { name: /新建空白项目/ }).first().click();
  await welcome.waitFor({ state: "detached" });
  await page
    .locator(".dt-status-pill[data-kind='draft']")
    .waitFor({ state: "visible" });
  await dialog("close");
  await until(() => app.exitCode !== null, "clean close from blank");
  await stop();
  console.log("PASS native first-run Welcome home, new blank and clean exit");

  // 2. File-association launch opens directly into editor (no Welcome), then full save/menu/recent cycle
  await start(seed);
  await button("打开页面 " + title).waitFor();
  assert.equal(await page.locator(".dt-welcome").count(), 0);
  await page
    .locator(".dt-status-pill[data-kind='saved']")
    .waitFor({ state: "visible" });
  assert.equal((await page.locator(".dt-doc-name").innerText()).trim(), title);

  await page.keyboard.press("Control+n");
  await button("打开页面 未命名设计").waitFor();
  await button("文字").click();
  await page.locator(".dt-dirty-dot").waitFor({ state: "visible" });
  await page
    .locator(".dt-status-pill[data-kind='dirty']")
    .waitFor({ state: "visible" });
  await until(() => fs.existsSync(backup), "autosave");
  assert.equal(read(backup).design.pages[0].board.layers[0].kind, "text");
  await button("文件菜单").click();
  await page.locator(".dt-menu[data-state='open']").waitFor();
  await page.keyboard.press("Delete");
  await page.keyboard.press("Escape");
  await page.locator(".dt-menu").waitFor({ state: "detached" });
  assert.equal(await layers(), 1, "Delete in menu must leave selection intact");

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
  await page
    .locator(".dt-status-pill[data-kind='saved']")
    .waitFor({ state: "visible" });
  assert.equal(await page.locator(".dt-dirty-dot").count(), 0);
  const doc = read(saved);
  assert.equal(doc.version, 1);
  assert.equal(doc.design.pages[0].board.layers.length, 1);

  // Verify DesktopUI FileMenu drawer, Recent submenu non-clipping, Desktop Settings & About modals
  await button("文件菜单").click();
  await page.locator(".dt-menu[data-state='open']").waitFor({ state: "visible" });
  await page.locator(".dt-menu").getByRole("menuitem", { name: /最近项目/ }).click();
  await page.locator(".dt-menu-recent").waitFor({ state: "visible" });
  const exitClipped = await page.evaluate(() => {
    const body = document.querySelector(".dt-menu-body").getBoundingClientRect();
    const quit = Array.from(document.querySelectorAll(".dt-menu [role='menuitem']")).pop()?.getBoundingClientRect();
    return !quit || quit.bottom > body.bottom + 2;
  });
  assert.equal(exitClipped, false, "Quit item should remain visible when Recent submenu expands");
  await page.screenshot({ path: path.join(dir, "02-native-editor-menu.png") });
  await page
    .locator(".dt-menu")
    .getByRole("menuitem", { name: /桌面设置与自动恢复/ })
    .click();
  await page.locator("dialog.dt-dialog[open]").waitFor({ state: "visible" });
  await page.keyboard.press("Control+n");
  await drop(JSON.stringify(initial));
  assert.equal(await layers(), 1, "modal should block new and drop");
  assert.equal(await page.locator(".dt-dirty-dot").count(), 0);
  await page
    .locator("dialog.dt-dialog[open]")
    .getByRole("button", { name: "关于 Archē" })
    .click();
  await page
    .locator("dialog.dt-dialog[open]")
    .getByText("v0.1.0")
    .waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await page.locator("dialog.dt-dialog[open]").waitFor({ state: "detached" });

  // Return to Welcome and reopen saved project from recent list
  await button("欢迎首页").click();
  await page.locator(".dt-welcome").waitFor({ state: "visible" });
  await page
    .locator(".dt-welcome")
    .getByRole("button", { name: /未命名设计/ })
    .first()
    .click();
  await page.locator(".dt-welcome").waitFor({ state: "detached" });
  await until(async () => (await layers()) === 1, "reopen from recent");
  await idle();

  await page.keyboard.press("Control+n");
  await until(async () => (await layers()) === 0, "new canvas");
  await launch(saved);
  await until(async () => (await layers()) === 1, "second-instance open");
  await idle();
  await page.keyboard.press("Control+s");
  await until(() => read(saved).updated !== doc.updated, "resave");
  assert.deepEqual(read(saved).design, doc.design);
  // The atomic replacement is visible before recovery cleanup and recent-list writes.
  await idle();
  await page.keyboard.press("Control+o");
  await dialog("cancel");
  assert.equal(await layers(), 1);
  await page.screenshot({ path: path.join(dir, "03-native-editor.png") });
  console.log(
    "PASS native new, menu, modals, recent reopen, close guard, atomic save, round trip",
  );

  // 3. Offline AI ZIP export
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

  // 4. Drag overlay, corrupt/version rejection, .arche & .json drop, conflict protection
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["{}"], "preview.arche"));
    window.dispatchEvent(
      new DragEvent("dragover", { dataTransfer: transfer, cancelable: true }),
    );
  });
  await page.locator(".dt-drop-overlay").waitFor({ state: "visible" });
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["{}"], "preview.arche"));
    window.dispatchEvent(
      new DragEvent("dragleave", { dataTransfer: transfer, cancelable: true }),
    );
  });
  await page.locator(".dt-drop-overlay").waitFor({ state: "detached" });

  await drop("{");
  await until(
    async () => (await text()).includes("文件可能已损坏"),
    "invalid file rejection",
  );
  assert.equal(await layers(), 1);
  assert.equal(await page.locator(".dt-error-banner").getByText("重试保存").count(), 0);
  assert.equal(await page.locator(".dt-status-pill[data-kind='saved']").count(), 1);
  await drop(JSON.stringify({ ...initial, version: 99 }));
  await until(
    async () => (await text()).includes("不支持"),
    "version rejection",
  );
  assert.equal(await layers(), 1);
  await drop(JSON.stringify(initial));
  await until(
    () => fs.existsSync(backup) && read(backup).design.title === title,
    "drop .arche as unsaved copy",
  );
  await page.keyboard.press("Control+n");
  await dialog("cancel");
  assert.equal(read(backup).design.title, title);

  // Drop exported .json design file as unsaved copy
  await drop(
    JSON.stringify({ ...initial.design, title: "JSON导入验证" }),
    "导入.json",
  );
  await dialog("discard");
  await until(
    () =>
      fs.existsSync(backup) && read(backup).design.title === "JSON导入验证",
    "drop .json as unsaved copy",
  );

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
  // Multi-select both layers and verify .st-selection does not overlap .dt-bar or .st-actions
  await page.keyboard.press("Control+a");
  await page.locator(".st-selection").waitFor({ state: "visible" });
  const multiOverlap = await page.evaluate(() => {
    const sel = document.querySelector(".st-selection").getBoundingClientRect();
    const act = document.querySelector(".st-actions").getBoundingClientRect();
    const head = document.querySelector(".st-head").getBoundingClientRect();
    const sameRow = sel.top < head.bottom - 2;
    return sameRow && sel.right > act.left + 1;
  });
  assert.equal(multiOverlap, false, "Multi-select bar must not overlap .st-actions");
  await page.keyboard.press("Escape");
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
    "PASS drag overlay, corrupt/version rejection, .arche/.json drop, dirty guard and external conflict",
  );

  // 5. Forced termination, restart recovery + missing recent cleanup on Welcome, and explicit discard
  await stop();
  fs.unlinkSync(seed);
  await delay(300);
  await start();
  await page.locator(".dt-welcome").waitFor({ state: "visible" });
  await page.locator(".dt-recovery-card").waitFor({ state: "visible" });
  assert.ok(await button("模板与导入").isDisabled());
  assert.ok(await button("双卡片示例").isDisabled());
  await page.keyboard.press("Control+n");
  assert.equal(await page.locator(".dt-recovery-card").count(), 1);
  const missingRow = page.locator(".dt-recent-item[data-missing='true']");
  await missingRow.waitFor({ state: "visible" });
  await page.screenshot({
    path: path.join(dir, "04-native-welcome-recovery.png"),
  });
  await page
    .locator(".dt-welcome")
    .getByRole("button", { name: /清除失效路径/ })
    .click();
  await until(async () => (await missingRow.count()) === 0, "clear missing recent");
  await page
    .locator(".dt-recovery-card")
    .getByRole("button", { name: /恢复草稿/ })
    .click();
  await page.locator(".dt-welcome").waitFor({ state: "detached" });
  await until(async () => (await layers()) === 2, "crash restore");
  await dialog("close");
  await dialog("discard");
  await until(() => app.exitCode !== null, "clean shutdown");
  assert.ok(!fs.existsSync(backup));
  await stop();

  // Corrupt recovery must be archived, then native Save on close must persist the edit.
  fs.writeFileSync(backup, "{");
  fs.writeFileSync(seed, JSON.stringify(initial));
  await start(seed);
  await button("打开页面 " + title).waitFor();
  const archive = fs.readdirSync(root).find((name) => /^recovery-\d+\.arche$/.test(name));
  assert.ok(archive);
  assert.equal(fs.readFileSync(path.join(root, archive), "utf8"), "{");
  await button("文字").click();
  await page.locator(".dt-dirty-dot").waitFor();
  await dialog("close");
  await dialog("save");
  await until(() => app.exitCode !== null, "save and close");
  assert.equal(read(seed).design.pages[0].board.layers.length, 1);
  assert.ok(!fs.existsSync(backup));
  console.log("PASS corrupt recovery archival and native save on close");
  await stop();
  fs.mkdirSync(backup);
  await start();
  await page.locator(".dt-welcome-error").waitFor();
  await page.locator('.dt-offline-chip[data-autosave="off"]').waitFor();
  await idle();
  await page.keyboard.press("Control+n");
  await page.locator(".dt-welcome").waitFor({ state: "detached" });
  await idle();
  await dialog("close");
  await until(() => app.exitCode !== null, "quit with inaccessible recovery");
  assert.ok(fs.statSync(backup).isDirectory());
  console.log("PASS unusable recovery path preserved, autosave paused and exit available");
  assert.deepEqual(externalRequests, []);
  assert.deepEqual(errors, []);
  console.log(
    "PASS forced termination, missing recent cleanup, restart recovery and explicit discard",
    dir,
  );
} finally {
  if (app?.exitCode === null) app.kill();
  await browser?.close();
}
