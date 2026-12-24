import { chromium } from "playwright";
import { serve, urlFor } from "../examples/vanilla/server.ts";
import { once } from "node:events";
import fs from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { unzipSync, strFromU8 } from "fflate";
const [mode, scenario = "normal", P = "1", N = "500", rounds = "12"] =
  process.argv.slice(2);
assert(["web", "offline"].includes(mode));
assert(
  [
    "normal",
    "limits",
    "zip",
    "deep",
    "free",
    "small",
    "soak",
    "recovery",
  ].includes(scenario),
);
const offline = mode === "offline",
  pages = +P,
  n = +N;
if (scenario === "limits")
  assert(pages === 1 && n === 500, "limits needs 1 page and 500 layers");
assert(Number.isInteger(pages) && pages > 0 && pages <= 140);
assert(Number.isInteger(n) && n > 0 && n <= 500);
assert(Number.isInteger(+rounds) && +rounds > 0 && +rounds <= 10000);
const server = offline ? null : serve("apps/gallery/dist", 0);
if (server) await once(server, "listening");
const url = server
  ? urlFor(server) + "/#studio"
  : pathToFileURL("output/Arche.html").href;
// Synthetic, self-contained button fixture for an isolated browser profile.
const base = {
  schema: 1,
  uiVersion: "0.2.0",
  title: "未命名设计",
  brief: "",
  width: 1440,
  height: 900,
  background: "#ffffff",
  layers: [
    {
      id: "example",
      parent: null,
      kind: "button",
      name: "按钮",
      x: 638,
      y: 422,
      w: 164,
      h: 56,
      fill: "#6854e6",
      ink: "#ffffff",
      opacity: 1,
      radius: 12,
      stroke: "#dcdfea",
      border: 0,
      hidden: false,
      locked: false,
      clip: false,
      mode: "light",
      theme: "default",
      text: "立即查看",
      font: 18,
      weight: 600,
      align: "center",
      note: "",
      required: false,
      effects: {},
      props: {},
    },
  ],
  assets: {},
};
const make = (i, j) => ({
  ...base.layers[0],
  name: "item" + j,
  id: "l" + i + "_" + j,
  w: 51,
  h: 36,
  x: 10 + 56 * (j % 25),
  y: 10 + 43 * Math.floor(j / 25),
  text: String(j),
  font: 12,
  ...(["deep", "free", "small"].includes(scenario)
    ? {
        kind: "frame",
        parent: j ? "l" + i + "_" + (j - 1) : null,
        w: scenario === "small" ? 20 : 500,
        h: scenario === "small" ? 20 : 500,
        x: 0,
        y: 0,
        flow: scenario === "free" ? undefined : "auto",
      }
    : {}),
});
const design = {
  schema: 2,
  id: "load",
  title: "压力测试",
  brief: "synthetic",
  activePageId: "p0",
  pages: Array.from({ length: pages }, (_, i) => ({
    id: "p" + i,
    board: {
      ...base,
      title: "Test" + i,
      layers: Array.from({ length: n }, (_, j) => make(i, j)),
    },
  })),
  links: Array.from(
    { length: pages > 1 ? pages * Math.min(n, 10) : 0 },
    (_, j) => {
      const i = Math.floor(j / Math.min(n, 10));
      return {
        page: "p" + i,
        layer: "l" + i + "_" + (j % Math.min(n, 10)),
        trigger: "click",
        action: "jump",
        target: "p" + ((i + 1) % pages),
      };
    },
  ),
};
const browser = await chromium.launch({
  channel: process.env.EDGE_PROBE
    ? "msedge"
    : process.env.FULL_PROBE
      ? "chromium"
      : undefined,
});
const ctx = await browser.newContext({
  offline,
  viewport: { width: 1440, height: 920 },
});
const page = await ctx.newPage();
const session = await page.context().newCDPSession(page);
const errors = [];
let crashed;
const fail = new Promise((_, reject) => {
  crashed = reject;
});
const start = Date.now();
page.on("crash", () => {
  console.log("CRASH", Date.now() - start);
  errors.push("crash");
  crashed(Error("renderer crash"));
});
page.on("pageerror", (e) => {
  console.log("JSERROR", e.message.slice(0, 200));
  errors.push(e.message);
});
page.setDefaultTimeout(20000);
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const press = (k) => page.keyboard.press(k);
const render = () =>
  page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
      ),
  );
const heap = async () =>
  Math.round((await session.send("Runtime.getHeapUsage")).usedSize / 1048576);
const waitSaved = async () => {
  await page.waitForTimeout(400);
  await page.locator(".st-save[data-state=已保存]").waitFor();
};
const loaded = () =>
  page.locator(".st-paper [data-layer=l0_0]").waitFor({ state: "attached" });
const upload = async (buf) => {
  await click("设计文件");
  await page
    .locator(".st-start input[type=file]")
    .setInputFiles({
      name: "stress.json",
      mimeType: "application/json",
      buffer: buf,
    });
};
const download = async (name) => {
  const [d] = await Promise.all([
    page.waitForEvent("download", { timeout: 115000 }),
    click(name),
  ]);
  return fs.readFileSync(await d.path());
};
let phase = "";
const time = async (label, f) => {
  phase = label;
  const t = Date.now();
  await f();
  console.log(label, Date.now() - t, "ms", await heap(), "MiB");
};
const stats = (a) =>
  [0.5, 0.95, 1].map(
    (p) => a.slice().sort((a, b) => a - b)[Math.ceil(p * a.length) - 1],
  );
const check = async (delta = 0) => {
  await click("导出");
 if(await page.locator('.st-bundle [aria-expanded=false]').count())await page.locator('.st-bundle [aria-expanded=false]').click()
  phase = "download-json";
  const result = JSON.parse(await download("下载设计文件"));
  await click("关闭");
  const data = result.schema === 1 ? [{ board: result }] : result.pages;
  assert.equal(data.length, pages);
  assert.equal(result.links?.length ?? 0, design.links.length);
  for (const [i, p] of data.entries()) {
    assert.equal(p.board.layers.length, n);
    for (const [j, l] of p.board.layers.entries()) {
      const original = design.pages[i].board.layers[j];
      assert.equal(l.id, original.id);
      assert.equal(l.parent, original.parent);
      if (scenario !== "deep" && scenario !== "small")
        assert.equal(l.x, original.x + (i === 0 ? delta : 0));
      assert.equal(l.text, original.text);
    }
  }
};
const timeout = setTimeout(
  () => {
    console.log("WATCHDOG", phase);
    process.exitCode = 1;
    browser.close().catch(() => {});
  },
  scenario === "soak" ? 900000 : 150000,
);
try {
  await Promise.race([
    fail,
    (async () => {
      const raw = Buffer.from(JSON.stringify(design));
      const buffer = process.env.PAD_25
        ? Buffer.concat([raw, Buffer.alloc(25 * 1024 * 1024 - raw.length, 32)])
        : raw;
      console.log(
        mode,
        scenario,
        pages,
        n,
        rounds,
        buffer.length,
        browser.version(),
      );
      await page.goto(url);
      await page.locator(".st-paper").waitFor();
      if (scenario === "recovery") {
        // Simulate a failing scene mount without touching the application bundle.
        await page.evaluate(() => {
          const set = Element.prototype.setAttribute;
          Element.prototype.setAttribute = function (name, value) {
            if (name === "data-layer" && value === "l0_0")
              throw new Error("stress: canvas mount");
            return set.call(this, name, value);
          };
          window.restoreMount = () => {
            Element.prototype.setAttribute = set;
          };
        });
        await upload(buffer);
        await page.locator(".st-recovery").waitFor();
        const backup = JSON.parse(await download("导出备份"));
        assert.equal(backup.pages[0].board.layers.length, n);
        await page.evaluate(() => window.restoreMount());
        await click("重试");
        await loaded();
        await check();
      } else {
        await time("import", async () => {
          await upload(buffer);
          await loaded();
          await render();
        });
        await waitSaved();
        if (scenario === "normal" || scenario === "soak") {
          await press("Control+a");
          await render();
          const a = [];
          await time("nudge", async () => {
            for (let i = 0; i < +rounds; i++) {
              const t = Date.now();
              await press(i % 2 ? "ArrowLeft" : "ArrowRight");
              await render();
              a.push(Date.now() - t);
              if (scenario === "soak" && (i + 1) % 300 === 0) {
                await waitSaved();
                await session.send("HeapProfiler.collectGarbage");
                console.log(
                  "after GC",
                  i + 1,
                  await heap(),
                  "MiB",
                  await page.locator(".st-paper [data-layer]").count(),
                  "layers",
                );
              }
            }
            console.log("nudge ms p50/p95/max", stats(a));
          });
          await press("ArrowRight");
          await render();
          await press("Escape");
          if (pages > 1) {
            const v = [];
            await time("switch", async () => {
              for (let i = 0; i < 10; i++) {
                const t = Date.now();
                await page
                  .getByLabel("打开页面 Test" + (i % 2 ? 0 : pages - 1), {
                    exact: true,
                  })
                  .click();
                await render();
                v.push(Date.now() - t);
              }
              console.log("switch ms", stats(v));
            });
          }
          await waitSaved();
          await time("reload", async () => {
            await page.reload();
            await loaded();
            await render();
          });
          await time("json-check", () => check(1 + (Number(rounds) % 2)));
        } else if (scenario === "limits") {
          await press("Control+a");
          await press("Control+d");
          await page.locator(".st-toast").filter({ hasText: "500" }).waitFor();
          await check();
          design.pages[0].board.layers.push(make(0, 500));
          for (const [buf, re] of [
            [Buffer.from(JSON.stringify(design)), /格式有误/],
            [Buffer.alloc(25 * 1024 * 1024 + 1, 32), /25 MB/],
          ]) {
            await upload(buf);
            await page.locator(".st-msg").filter({ hasText: re }).waitFor();
            await click("关闭");
            await check();
          }
        } else if (scenario === "zip") {
          await click("导出");
          await time("zip", async () => {
            const file = await download("下载 AI 任务包");
            const zip = unzipSync(file);
            console.log("zip bytes", file.length);
            assert.equal(
              Object.keys(zip).filter((k) => k.endsWith(".png")).length,
              pages,
            );
            const doc = JSON.parse(strFromU8(zip["layout.json"]));
            assert.equal(doc.pages?.length ?? 1, pages);
            assert(zip["preview.html"].length > 1000);
          });
        } else if (["deep", "free", "small"].includes(scenario)) {
          await time("reload", async () => {
            await page.reload();
            await loaded();
            await render();
          });
          assert.equal(await page.locator(".st-paper [data-layer]").count(), n);
          await time("deep-json", check);
          phase = "layers";
          await click("图层");
          await render();
          assert.equal(await page.locator(".st-tree-row").count(), n);
        }
      }
      assert.deepEqual(
        errors.filter(
          (e) => scenario !== "recovery" || !e.includes("stress: canvas mount"),
        ),
        [],
      );
      console.log("PASS");
    })(),
  ]);
} catch (e) {
  console.log("FAIL", phase, e.message.slice(0, 100));
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
  await browser.close();
  server?.close();
}
