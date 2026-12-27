import {chromium, type Locator,type Page} from "playwright";
import { once } from "node:events";
import { execFileSync } from "node:child_process";
import { serve,urlFor } from "../examples/vanilla/server.ts";
import { checkNebulaTiles } from "./nebula-check.ts";
import { consumers } from "./consumers.ts";
import fs from "node:fs";
import assert from "node:assert/strict";

import manifest from "../catalog.json" with {type:"json"}
const {version,components}=manifest
declare global {interface Window{copied:string}}
const out = "output/playwright/";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const server = serve("apps/gallery/dist", 0);
await once(server, "listening");
const origin = urlFor(server);
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  reducedMotion: "no-preference",
});
await page.addInitScript(() =>
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (text:string) => {
        window.copied = text;
      },
    },
  }),
);
const errors:string[] = [];
page.setDefaultTimeout(10000);
page.on("pageerror", (err) => errors.push(err.message));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
const shot = (name:string) =>
  page.screenshot({ path: out + name + ".png", animations: "disabled" });
const button = (name:string, scope:Locator|Page = page) =>
  scope.getByRole("button", { name, exact: true });
const dialog = page.locator("dialog");
const open = async (title:string) => {
  await page.getByRole("link", { name: "打开" + title, exact: true }).click();
  await dialog.waitFor();
};
const close = async () => {
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
};
const count = async (n:number) =>
  assert.equal(await page.locator("article").count(), n);
const fit = async () =>
  assert(
    await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll("dialog")].every(
        (el) => el.scrollWidth <= el.clientWidth + 1,
      ),
    ),
  );
try {
  await page.goto(origin);
  await page.locator(".tile").first().waitFor();
  await count(components.length);
  await page.locator(".tile .lui-map [data-atlas=ready]").waitFor()
  await page.locator(".tile .lui-orb [data-renderer]").waitFor()
  // Verify sidebar footer icons ("设置" and "使用指南") align cleanly on the left
  const footIcons = await page.locator("aside .foot button").evaluateAll((btns) =>
    btns.map((b) => {
      const svg = b.querySelector("svg")!.getBoundingClientRect();
      return { left: Math.round(svg.left), width: Math.round(svg.width) };
    }),
  );
  assert.equal(footIcons.length, 2);
  assert(
    Math.abs(footIcons[0].left - footIcons[1].left) <= 1 && footIcons[0].width >= 17,
    "Sidebar footer icons misaligned: " + JSON.stringify(footIcons),
  );
  await shot("desktop");
  await page.locator('aside button').filter({hasText:"设计规范"}).click()
  await page.locator(".composition .lui-photo-map [data-atlas=ready]").waitFor()
  await button('下一个地点').click()
  assert.equal(await page.locator(".album b").innerText(),"广州")
  await button('大').click()
  assert.equal(await page.locator('.composition .lui-metric').getAttribute('data-size'),'lg')
  await button('复制强调色变量').click()
  assert.match(await page.evaluate(()=>window.copied),/^--long-accent: #6354e5;/)
  await page.screenshot({path:out+'design.png',fullPage:true})
  await page.locator('aside button').filter({hasText:'全部组件'}).click()
  await button("收藏流光卡片").click();
  await page.reload();
  await page.locator("aside button").filter({ hasText: "我的收藏" }).click();
  await count(1);
  await button("收藏流光卡片").click();
  await count(0);
  await button("查看全部").click();
  await page.keyboard.press("Control+k");
  await page.keyboard.type("beam");
  await count(1);
  await button("清空搜索").click();
  await page.getByLabel("组件来源").selectOption("Dashboard");
  await count(components.filter((c) => c.source.includes("Dashboard")).length);
  await page.getByLabel("组件来源").selectOption({ index: 0 });
  await page.getByLabel("技术栈").selectOption("原生 JS");
  await open("流光卡片");
  assert.match(await dialog.locator("pre.code").innerText(), /createBeamCard/);
  await close();
  await page.getByLabel("技术栈").selectOption({ index: 0 });
  await button("列表视图").click();
  await button("切换明暗主题").click();
  await shot("list-dark");
  // Verify dark-mode Settings dialog heading contrast
  await button("设置").click();
  await dialog.waitFor();
  const darkH3Color = await dialog.locator(".st-set-section h3").first().evaluate((el) => {
    const m = getComputedStyle(el).color.match(/\d+/g)?.map(Number) ?? [0, 0, 0];
    return (m[0] + m[1] + m[2]) / 3;
  });
  assert(darkH3Color > 110, `Settings dark h3 too dim: avg RGB=${darkH3Color}`);
  await close();
  await button("网格视图").click();
  await button("切换明暗主题").click();
  await page.locator("aside button").filter({ hasText: "灵感库" }).click();
  await page.getByText("查看组件").first().click();
  await dialog.waitFor();
  await close();
  await page.locator("aside button").filter({ hasText: "全部组件" }).click();
  await button("使用指南").click();
  await dialog.waitFor();
  const link='<link rel="stylesheet" href="./long-ui/styles.css">'
  assert((await dialog.innerText()).includes(link))
  assert((await dialog.innerText()).includes("pnpm use-ui-source"))
  await close();
  const files = [];
  const snippetDir = out + "snippets";
  fs.mkdirSync(snippetDir, { recursive: true });
  execFileSync(process.execPath, ["packages/ui/dist/export.js", snippetDir]);
  fs.writeFileSync(
    snippetDir + "/index.html",
    '<!doctype html><meta charset="utf-8">'+link+'<body><button id="plain">Plain</button></body>',
  );
  for (const c of components) {
    await open(c.title);
    if (c.name === "FloatingDock") {
      await dialog.getByLabel("方向").selectOption("vertical");
      await dialog.getByLabel("背景材质").selectOption("solid");
      assert.equal(
        await dialog.locator(".lui-dock").getAttribute("data-orientation"),
        "vertical",
      );
      assert.match(await dialog.locator(".code").innerText(), /solid/);
      await button("重置", dialog).click();
      await button("风格对比", dialog).click();
      const dualBoxes = await dialog.locator(".samples .sample").evaluateAll((nodes) =>
        nodes.map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top };
        }),
      );
      assert.equal(dualBoxes.length, 2);
      assert(
        Math.abs(dualBoxes[0].top - dualBoxes[1].top) < 4 && dualBoxes[1].left >= dualBoxes[0].right - 2,
        "Dual style compare should be side-by-side on desktop: " + JSON.stringify(dualBoxes),
      );
      const backgrounds = await dialog
        .locator(".lui-dock")
        .evaluateAll((nodes) =>
          nodes.map((el) => getComputedStyle(el).backgroundColor),
        );
      assert.equal(new Set(backgrounds).size, 2);
      await shot("compare");
      await button("风格对比", dialog).click();
    }
    if (c.name === "UsageCapsule") {
      await dialog.getByLabel("模拟缺失").check();
      assert.equal(await dialog.locator(".lui-usage strong").innerText(), "—");
      await dialog.getByLabel("隐私模式").check();
      assert.doesNotMatch(
        await dialog.locator(".lui-usage").innerText(),
        /6830|6,830/,
      );
    }
    if (c.name === "SegmentedControl") {
      await button("代码", dialog).click();
      assert.equal(
        await button("代码", dialog).getAttribute("aria-pressed"),
        "true",
      );
    }
    if (c.name === "StatusBadge") {
      await dialog.getByLabel("当前状态").selectOption("error");
      assert.equal(await dialog.locator("[role=status]").innerText(), "异常");
      await dialog.getByPlaceholder("使用默认文案").fill("a".repeat(150));
      const within = await dialog
        .locator(".lui-badge")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
      assert(within);
    }
    await button("复制代码", dialog).click();
    const copied = await page.evaluate(() => window.copied);
    assert.equal(
      copied.replaceAll("\r\n", "\n"),
      (await dialog.locator("pre.code").textContent())!,
    );
    const file=out+c.name+".ts"
    assert(copied.includes("from '@long/ui'"))
    fs.writeFileSync(file,copied)
    files.push(file)
    await button('React',dialog).click()
    const react=(await dialog.locator('pre.code').textContent())!
    assert(react.includes("from '@long/ui/react'"))
    fs.writeFileSync(file+'x',react)
    files.push(file+'x')
    await button("原生 JS", dialog).click();
    assert((await dialog.locator("pre.code").innerText()).includes(link))
    if(c.name==="SeatPicker"){
      assert.match(copied,/use-ui-source/)
      assert.match(react,/use-ui-source/)
      assert.equal(await dialog.locator(".install-cmd").innerText(),'pnpm use-ui-source "<项目路径>" public')
      await button("复制安装命令", dialog).click();
      assert.equal(await page.evaluate(() => window.copied), 'pnpm use-ui-source "<项目路径>" public');
    }
    assert(
      (await dialog.locator("pre.code").innerText()).includes(
        "create" + c.name,
      ),
    );
    fs.writeFileSync(
      snippetDir + "/" + c.name + ".js",
      (await dialog.locator("pre.code").textContent())!,
    );
    await button("API", dialog).click();
    await dialog.locator(".api").waitFor();
    await close();
  }
  execFileSync(
    process.execPath,
    [
      "node_modules/typescript/bin/tsc",
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--jsx",
      "react-jsx",
      "--module",
      "ESNext",
      "--moduleResolution",
      "Bundler",
      "--target",
      "ES2022",
      ...files,
    ],
    { stdio: "inherit" },
  );
  const demo = serve(snippetDir, 0);
  await once(demo, "listening");
  const native = await browser.newPage();
  native.on("pageerror", (e) => errors.push(e.message));
  try {
    await native.goto(urlFor(demo));
    await checkNebulaTiles(native);
    for (const c of components)
      await native.addScriptTag({ url: "./" + c.name + ".js", type: "module" });
    assert.equal(
      await native.locator("body > .lui").count(),
      components.length,
    );
    assert.equal(
      await native
        .locator("#plain")
        .evaluate((e) => getComputedStyle(e).getPropertyValue("--lui-accent")),
      "",
    );
    assert.match(await native.locator('.lui-seat').evaluate(el=>getComputedStyle(el).getPropertyValue('--lui-seat-blue')), /#2563eb/i)
    await native.locator(".lui-segments button").last().click();
    assert.equal(
      await native
        .locator(".lui-segments button")
        .last()
        .getAttribute("aria-pressed"),
      "true",
    );
    console.log("PASS browser modules from gallery, host styles");
  } finally {
    await native.close();
    demo.close();
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await fit();
    if (width === 390) await shot("mobile");
    await open("悬浮导航");
    await button("风格对比", dialog).click();
    await fit();
    if (width === 390) await shot("mobile-detail");
    await dialog.getByLabel("图标个数").fill("6");
    await dialog.getByLabel("图标大小").fill("64");
    await dialog.getByLabel("间距").fill("24");
    const dims = await dialog.locator(".lui-dock button").first().boundingBox();
    assert(dims);assert(Math.abs(dims.width - dims.height) < 2, JSON.stringify(dims));
    await close();
    await button("展开菜单").click();
    await page.locator("aside button").filter({ hasText: "灵感库" }).click();
    await fit();
    await button("展开菜单").click();
    await page.locator("aside button").filter({ hasText: "全部组件" }).click();
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS gallery",
    version,
    "filters, bookmarks, design tokens, themes, copy, TypeScript, TSX, mobile 390/320",
  );
  if (process.argv[2] !== "gallery") await consumers(browser, version);
} finally {
  await browser.close();
  server.close();
}
