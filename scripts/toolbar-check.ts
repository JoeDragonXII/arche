import assert from "node:assert/strict";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
import { chromium, type Locator } from "playwright";
import { serve, urlFor } from "../examples/vanilla/server.ts";

const browser = await chromium.launch();
const server = serve("apps/gallery/dist", 0);
await once(server, "listening");
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(8500);
const output = "output/playwright/toolbar";
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
const click = (name: string) =>
  page.getByRole("button", { name, exact: true }).click();
const paper = page.locator(".st-paper");
const toolbar = '[data-name="空白工具栏"]';
const bar = paper.locator(toolbar);

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  assert(rect);
  return rect;
}

async function drop(item: string, x: number, y: number) {
  await page.locator('[data-item="' + item + '"]').first().hover();
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 10 });
  await page.mouse.move(x, y);
  await page.locator(".st-drop").waitFor();
  await page.mouse.up();
  await page.locator(".st-drop").waitFor({ state: "detached" });
}

async function resize(width: number, height: number) {
  const scale = (await box(paper)).width / 1440;
  const before = await box(bar);
  const handle = await box(page.locator(".moveable-se"));
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(
    x + width * scale - before.width,
    y + height * scale - before.height,
    { steps: 14 },
  );
  await page.mouse.up();
  const after = await box(bar);
  assert(
    Math.abs(after.width / scale - width) < 12 &&
      Math.abs(after.height / scale - height) < 12,
    "工具栏未随拖拽调整尺寸",
  );
}

async function verify(target: Locator, axis: "x" | "y", count: number) {
  await target.waitFor();
  const { width, height, buttons } = await target.evaluate(
    (root: HTMLElement) => {
      const parent = root.getBoundingClientRect();
      const scale = parent.width / root.offsetWidth;
      const buttons = Array.from(
        root.querySelectorAll<HTMLElement>('[data-kind="button"]'),
        (node) => {
          const r = node.getBoundingClientRect();
          return {
            name: node.dataset.name,
            x: (r.x - parent.x) / scale,
            y: (r.y - parent.y) / scale,
            w: r.width / scale,
            h: r.height / scale,
          };
        },
      );
      return { width: root.offsetWidth, height: root.offsetHeight, buttons };
    },
  );
  assert.equal(width > height, axis === "x");
  assert.equal(buttons.length, count);
  buttons.sort((a, b) => a[axis] - b[axis]);
  let end = 0;
  for (const b of buttons) {
    assert(
      b.x >= -1 &&
        b.y >= -1 &&
        b.x + b.w <= width + 1 &&
        b.y + b.h <= height + 1,
      b.name + " 越界",
    );
    assert(b[axis] >= end - 1, b.name + " 与前一按钮重叠");
    end = b[axis] + (axis === "x" ? b.w : b.h);
  }
}

async function download(name: string, ext: string) {
 if(await page.locator('.st-bundle [aria-expanded=false]').count())await page.locator('.st-bundle [aria-expanded=false]').click()
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    click(name),
  ]);
  await file.saveAs(output + ext);
}

try {
  await page.goto(urlFor(server) + "/#studio");
  await click("新建空白画板");
  await paper.locator(".ls-layer").first().waitFor({ state: "detached" });
  const canvas = await box(paper);
  await drop(
    "toolbar",
    canvas.x + canvas.width * 0.35,
    canvas.y + canvas.height * 0.22,
  );
  await paper.locator(".st-empty-flow").waitFor();
  await page.locator('.st-basic-item[data-item="like"]').click();
  await page.locator('.st-basic-item[data-item="button"]').click();
  await verify(bar, "x", 2);
  await page.mouse.click((await box(bar)).x + 4, (await box(bar)).y + 4);
  await resize(180, 420);
  await verify(bar, "y", 2);
  await page.keyboard.press("Control+z");
  await verify(bar, "x", 2);
  await page.keyboard.press("Control+y");
  await verify(bar, "y", 2);
  await page
    .locator(".st-save[data-state=已保存]")
    .waitFor({ state: "attached" });
  await page.reload();
  await verify(bar, "y", 2);
  await page.screenshot({ path: output + "-vertical.png" });
  await page.mouse.click((await box(bar)).x + 4, (await box(bar)).y + 4);
  await click("属性");
  await click("横向");
  await verify(bar, "x", 2);
  await click("预览");
  await verify(page.locator(".lv-paper").locator(toolbar), "x", 2);
  const like = page.locator(".lv-paper").getByRole("button", { name: "收藏按钮" });
  await like.click();
  assert.equal(await like.getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await click("导出");
  await download("下载动态 HTML", ".html");
  await download("下载设计文件", ".json");
  await click("关闭");
  const offline = await browser.newPage({ offline: true });
  await offline.goto(pathToFileURL(output + ".html").href);
  await verify(offline.locator(toolbar), "x", 2);
  assert.deepEqual(errors, []);
  console.log("PASS toolbar resize, nested insert, undo/redo, reload, preview and offline HTML");
} catch (error) {
  await page.screenshot({ path: output + "-failure.png" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
  server.close();
}
