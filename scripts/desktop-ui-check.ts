import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

type DevAdapterApi = {
  setScenario(patch: Record<string, unknown>): void;
  getSnapshot(): { closedCount: number };
};
declare global {
  interface Window {
    __ARCHE_DEV__?: DevAdapterApi;
  }
}

const outDir = path.resolve("output/playwright/desktop-ui");
fs.mkdirSync(outDir, { recursive: true });

const vite = await createServer({
  root: path.resolve("apps/gallery"),
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0, strictPort: false },
});
await vite.listen();
const address = vite.httpServer?.address();
assert(address && typeof address === "object");
const baseUrl = `http://127.0.0.1:${address.port}/desktop-preview.html`;

const browser = await chromium.launch();
const errors: string[] = [];

async function makePage(opts?: {
  width?: number;
  height?: number;
  scale?: number;
  reducedMotion?: "reduce" | "no-preference";
}) {
  const page = await browser.newPage({
    viewport: { width: opts?.width ?? 1280, height: opts?.height ?? 820 },
    deviceScaleFactor: opts?.scale ?? 2,
    reducedMotion: opts?.reducedMotion ?? "no-preference",
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
  });
  return page;
}

try {
  // 1. Splash screen (HiDPI 2x)
  {
    const page = await makePage();
    await page.goto(`${baseUrl}?scenario=splash`);
    const splash = page.locator(".dt-splash");
    await splash.waitFor({ state: "visible" });
    assert(await splash.getByText("太初 · Archē").isVisible());
    assert(await splash.getByText("v0.1.0").isVisible());
    await page.screenshot({ path: path.join(outDir, "01-splash.png") });
    await page.close();
  }

  // 2. Empty Welcome screen
  {
    const page = await makePage();
    await page.goto(`${baseUrl}?scenario=empty`);
    const empty = page.locator(".dt-empty-recent[data-state='empty']");
    await empty.waitFor({ state: "visible" });
    assert(await empty.getByText("还没有最近打开的项目").isVisible());
    await page.screenshot({ path: path.join(outDir, "03-welcome-empty.png") });
    await page.close();
  }

  // 3. Full Desktop UI Journey (Welcome -> New -> Edit -> Menu -> Save -> Error/Retry -> SaveAs -> Close Confirm -> Reopen -> Recovery -> Settings/About -> Drag Overlay -> Narrow)
  {
    const page = await makePage();
    await page.goto(`${baseUrl}?scenario=welcome`);

    const welcome = page.locator(".dt-welcome");
    await welcome.waitFor({ state: "visible" });

    // Recovery banner & missing path present on Welcome
    await page.locator(".dt-recovery-card").waitFor({ state: "visible" });
    const missingRow = page.locator(".dt-recent-item[data-missing='true']");
    assert.equal(await missingRow.count(), 1);
    assert(await missingRow.getByText("路径已失效").isVisible());
    await page.screenshot({
      path: path.join(outDir, "02-welcome-recent-recovery.png"),
    });

    // Clear missing path entry
    await welcome.getByRole("button", { name: /清除失效路径/ }).click();
    assert.equal(await missingRow.count(), 0);

    // Dismiss recovery on Welcome so we can start a fresh flow
    await welcome.getByRole("button", { name: "放弃恢复" }).click();
    await page.locator(".dt-recovery-card").waitFor({ state: "detached" });

    // New blank project
    await welcome.getByRole("button", { name: /新建空白项目/ }).click();
    await welcome.waitFor({ state: "detached" });

    // Verify topbar integrated bar
    const bar = page.locator(".dt-bar");
    await bar.waitFor({ state: "visible" });
    assert(await bar.locator(".dt-status-pill[data-kind='draft']").isVisible());

    // Edit title & add layer -> dirty state
    await page.getByTestId("dev-title-input").fill("登录页设计");
    await page.getByTestId("dev-add-layer").click();
    await page.getByTestId("dev-add-layer").click();

    assert(await bar.locator(".dt-dirty-dot").isVisible());
    const dirtyStatus = bar.locator(".dt-status-pill[data-kind='dirty']");
    await dirtyStatus.waitFor({ state: "visible" });
    assert.equal((await dirtyStatus.textContent())?.trim(), "未保存");

    // Open File Menu & observe real directional drawer animation + keyboard navigation
    const menuTrigger = bar.getByRole("button", { name: "文件菜单" });
    await menuTrigger.click();
    const menu = page.locator(".dt-menu[role='menu']");
    await menu.waitFor({ state: "visible" });
    await page.locator(".dt-menu[data-state='open']").waitFor();

    // Verify keyboard navigation inside File Menu
    await page.keyboard.press("ArrowDown");
    const activeRole = await page.evaluate(
      () => document.activeElement?.getAttribute("role"),
    );
    assert.equal(activeRole, "menuitem");

    await page.screenshot({ path: path.join(outDir, "04-editor-file-menu.png") });

    // Escape closes menu and restores focus to trigger
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    const focusedLabel = await page.evaluate(
      () => document.activeElement?.getAttribute("aria-label"),
    );
    assert.equal(focusedLabel, "文件菜单");

    // Save via File Menu -> saving -> saved
    await page.evaluate(() => window.__ARCHE_DEV__?.setScenario({ saveDelayMs: 120 }));
    await menuTrigger.click();
    await menu.getByRole("menuitem", { name: /^保存/ }).click();
    await bar.locator(".dt-status-pill[data-kind='saving']").waitFor({ state: "visible" });
    await bar.locator(".dt-status-pill[data-kind='saved']").waitFor({ state: "visible" });
    assert.equal(await bar.locator(".dt-dirty-dot").count(), 0);

    // Save failure feedback (must NOT falsely show saved)
    await page.getByTestId("dev-add-layer").click();
    await page.evaluate(() =>
      window.__ARCHE_DEV__?.setScenario({ failNextSave: true, saveDelayMs: 40 }),
    );
    await bar.getByRole("button", { name: /^保存/ }).click();
    const errorBanner = page.locator(".dt-error-banner[role='alert']");
    await errorBanner.waitFor({ state: "visible" });
    assert(await bar.locator(".dt-status-pill[data-kind='error']").isVisible());
    assert(await bar.locator(".dt-dirty-dot").isVisible());
    await page.screenshot({ path: path.join(outDir, "05-editor-save-error.png") });

    // Retry save from error banner -> succeeds
    await errorBanner.getByRole("button", { name: "重试保存" }).click();
    await errorBanner.waitFor({ state: "detached" });
    await bar.locator(".dt-status-pill[data-kind='saved']").waitFor({ state: "visible" });

    // Save As
    await menuTrigger.click();
    await menu.getByRole("menuitem", { name: /另存为/ }).click();
    await bar.locator(".dt-status-pill[data-kind='saved']").waitFor({ state: "visible" });

    // Edit again -> Unsaved close confirmation -> Cancel -> Save & Continue
    await page.getByTestId("dev-add-layer").click();
    await menuTrigger.click();
    await menu.getByRole("menuitem", { name: "退出 Archē" }).click();
    const confirmDialog = page.locator(".dt-confirm-dialog[open]");
    await confirmDialog.waitFor({ state: "visible" });
    await page.screenshot({ path: path.join(outDir, "06-unsaved-confirm.png") });
    await confirmDialog.getByRole("button", { name: "取消", exact: true }).click();
    await confirmDialog.waitFor({ state: "detached" });

    await menuTrigger.click();
    await menu.getByRole("menuitem", { name: "退出 Archē" }).click();
    await confirmDialog.waitFor({ state: "visible" });
    await confirmDialog.getByRole("button", { name: "保存并继续" }).click();
    await confirmDialog.waitFor({ state: "detached" });
    const closedCount = await page.evaluate(
      () => window.__ARCHE_DEV__?.getSnapshot().closedCount ?? 0,
    );
    assert.equal(closedCount, 1);

    // Return to Welcome Home & Reopen saved project from Recent list
    await bar.getByRole("button", { name: "欢迎首页" }).click();
    await welcome.waitFor({ state: "visible" });
    await welcome.getByRole("button", { name: /登录页设计/ }).first().click();
    await welcome.waitFor({ state: "detached" });
    assert.equal(await bar.locator(".dt-doc-name").textContent(), "登录页设计");
    assert.equal(await page.getByTestId("dev-layer-list").locator("> div").count(), 4);

    // Desktop Settings modal & autosave toggle
    await menuTrigger.click();
    await menu.getByRole("menuitem", { name: /桌面设置与自动恢复/ }).click();
    const settingsDialog = page.locator("dialog.dt-dialog[open]");
    await settingsDialog.waitFor({ state: "visible" });
    const autosaveToggle = settingsDialog.getByLabel("开启自动恢复草稿");
    assert.equal(await autosaveToggle.isChecked(), true);
    await autosaveToggle.click();
    assert.equal(await autosaveToggle.isChecked(), false);
    await page.screenshot({ path: path.join(outDir, "07-desktop-settings.png") });

    // Switch to About modal
    await settingsDialog.getByRole("button", { name: "关于 Archē" }).click();
    const aboutDialog = page.locator("dialog.dt-dialog[open]");
    await aboutDialog.getByText("Windows x64").waitFor({ state: "visible" });
    await page.screenshot({ path: path.join(outDir, "08-about.png") });

    // Switch to Shortcuts modal & close with Escape
    await aboutDialog.getByRole("button", { name: "查看快捷键" }).click();
    await page.locator("dialog.dt-dialog[open]").getByText("Ctrl + Shift + S").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await page.locator("dialog.dt-dialog[open]").waitFor({ state: "detached" });

    // Drag-file overlay
    await page.evaluate(() => window.__ARCHE_DEV__?.setScenario({ draggingFile: true }));
    const dropOverlay = page.locator(".dt-drop-overlay");
    await dropOverlay.waitFor({ state: "visible" });
    assert.equal(
      await dropOverlay.evaluate((el) => getComputedStyle(el).pointerEvents),
      "none",
    );
    await page.screenshot({ path: path.join(outDir, "09-drop-overlay.png") });
    await page.evaluate(() => window.__ARCHE_DEV__?.setScenario({ draggingFile: false }));
    await dropOverlay.waitFor({ state: "detached" });

    // Editor-mode floating Recovery banner
    await page.evaluate(() =>
      window.__ARCHE_DEV__?.setScenario({
        recovery: { title: "异常断电草稿", updated: Date.now() - 120_000 },
      }),
    );
    const recoveryBanner = page.locator(".dt-recovery-banner");
    await recoveryBanner.waitFor({ state: "visible" });
    await recoveryBanner.getByRole("button", { name: "放弃" }).click();
    await recoveryBanner.waitFor({ state: "detached" });

    // Narrow window layout check (760x640)
    await page.setViewportSize({ width: 760, height: 640 });
    await page.waitForTimeout(80);
    const overlap = await page.evaluate(() => {
      const b = document.querySelector(".dt-bar")!.getBoundingClientRect();
      const a = document.querySelector(".st-actions")!.getBoundingClientRect();
      return {
        barRight: b.right,
        actionsLeft: a.left,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });
    assert(
      overlap.barRight <= overlap.actionsLeft + 2,
      `Topbar overlap on narrow viewport: ${JSON.stringify(overlap)}`,
    );
    assert.equal(overlap.overflowX, false, "Unexpected horizontal overflow at 760px");
    await page.screenshot({ path: path.join(outDir, "10-narrow-editor.png") });

    // Narrow Welcome screen check
    await bar.getByRole("button", { name: "欢迎首页" }).click();
    await welcome.waitFor({ state: "visible" });
    await page.screenshot({ path: path.join(outDir, "11-narrow-welcome.png") });

    await page.close();
  }

  // 4. Reduced motion check
  {
    const page = await makePage({ reducedMotion: "reduce" });
    await page.goto(`${baseUrl}?scenario=editor`);
    const bar = page.locator(".dt-bar");
    await bar.waitFor({ state: "visible" });
    await bar.getByRole("button", { name: "文件菜单" }).click();
    const menu = page.locator(".dt-menu[data-state='open']");
    await menu.waitFor({ state: "visible" });
    const transitionDur = await page
      .locator(".dt-menu-drawer")
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    assert.equal(transitionDur, "0s", `Expected 0s under reduced motion, got ${transitionDur}`);
    await page.close();
  }

  assert.equal(errors.length, 0, `Runtime errors:\n${errors.join("\n")}`);
  console.log("desktop-ui-check passed! Screenshots written to:", outDir);
} finally {
  await browser.close();
  await vite.close();
}
