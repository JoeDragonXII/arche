import { chromium, type Browser } from "playwright";
import { serve,urlFor } from "../examples/vanilla/server.ts";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import {pnpm} from "./use-ui.ts";
import assert from "node:assert/strict";

export async function consumers(browser:Browser, version:string,examples="examples",releases="releases") {
  for (const kind of ["react", "vanilla"]) {
    const base = path.resolve(examples,kind);
    const react = kind === "react";
    // pnpm 切换目录链接后，直接读当前安装，避免 Node 模块解析缓存沿用上一版本。
    const actual = path.join(base, "node_modules/@long/ui/package.json");
    assert.ok(
      fs.realpathSync(actual).startsWith(base + path.sep),
      "应为独立安装",
    );
    assert.equal(JSON.parse(fs.readFileSync(actual,"utf8")).version, version);
    const file = "long-ui-" + version + ".tgz";
    assert.deepEqual(
      fs.readFileSync(path.join(releases,file)),
      fs.readFileSync(path.join(base, "vendor", file)),
    );
    assert.ok(
      fs
        .readFileSync(path.join(base, "pnpm-lock.yaml"), "utf8")
        .includes("file:vendor/" + file),
    );
    pnpm(base,['--ignore-workspace','run','build'])
    if(!react){
      assert(!fs.existsSync(path.join(base, "node_modules/react")));
      assert.equal(
        JSON.parse(
          fs.readFileSync(path.join(base, "public/long-ui/version.json"),"utf8"),
        ).version,
        version,
      );
    }
    const server = serve(path.join(base, react ? "dist" : "public"), 0);
    await once(server, "listening");
    const page = await browser.newPage({
      viewport: { width: 375, height: 740 },
    });
    page.setDefaultTimeout(8000);
    const errors:string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 400) errors.push(res.url());
    });
    try {
      await page.goto(urlFor(server));
      assert((await page.locator("h1").innerText()).endsWith("v" + version));
      assert.equal(await page.locator(".lui").count(),16)
      for(const cls of ['segments','beam','badge','usage','dock','particles','aurora','orb','quantum','map','photo-map','metric','heatmap','keys','stack','compare']){
       assert.equal(await page.locator('.lui.lui-'+cls).count(),1,cls)
      }
      const seg = page.locator(".lui-segments button");
      assert.equal(await seg.nth(2).isDisabled(), true);
      await seg.nth(1).focus();
      await page.keyboard.press("Space");
      assert.equal(await page.locator("h2").innerText(), "收藏");
      assert.equal(await seg.nth(1).getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator(".lui-badge[role=status]").innerText(), "已过期");
      const dock = page.locator(".lui-dock button");
      await dock.first().hover();
      assert(
        Number(
          await dock
            .first()
            .evaluate((e) => (e as HTMLElement).style.getPropertyValue("--lui-zoom")),
        ) > 1,
      );
      await dock.first().click();
      assert.equal(await page.locator("h2").innerText(), "主页");
      assert.equal(await page.locator(".lui-badge[role=status]").innerText(), "运行中");
      const usage = page.locator(".lui-usage");
      assert.match(await usage.innerText(), /4,750/);
      await usage.click();
      assert.doesNotMatch(await usage.innerText(), /750/);
      assert.equal(
        await usage.evaluate((e) => (e as HTMLElement).style.getPropertyValue("--lui-ratio")),
        "0%",
      );
      await usage.click();
      assert.match(await usage.innerText(), /4,750/);
      const beam = page.locator(".lui-beam");
      await beam.hover();
      assert.match(
        await beam.evaluate((e) => (e as HTMLElement).style.getPropertyValue("--lui-x")),
        /px/,
      );
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      // The selected photo updates in three independent components in both apps.
      const album=page.locator('.lui-photo-map')
      await album.scrollIntoViewIfNeeded()
      await album.locator('[data-atlas="ready"]').waitFor()
      const title=album.locator('.lui-caption strong')
      assert.equal(await title.innerText(),'广州')
      await album.getByRole('button',{name:'下一个地点'}).click()
      assert.equal(await title.innerText(),'杭州')
      assert.equal(await page.locator('.lui-particles img').getAttribute('alt'),'远山')
      await page.locator('.lui-stack').getByRole('button',{name:'下一张照片'}).click()
      assert.equal(await title.innerText(),'上海')
      const split=page.locator('.lui-compare input')
      await split.focus();await page.keyboard.press('Home')
      assert.equal(await split.inputValue(),'0')
      await page.locator('.lui-keys button').first().focus()
      await page.keyboard.press('s')
      assert.equal(await page.locator('h2').innerText(),'收藏')
      assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'),null)
      await page.keyboard.press('h')
      assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'),'68')
      await page.locator('.lui-map').scrollIntoViewIfNeeded()
      await page.locator('.lui-map [data-atlas="ready"]').waitFor()
      await page.setViewportSize({width:1120,height:1020})
      await page.evaluate(()=>window.scrollTo(0,0))
      await page.locator('.lui-orb [data-renderer]').waitFor()
      await page.screenshot({path:'output/playwright/'+kind+'-consumer.png',fullPage:true})
      await page.emulateMedia({ reducedMotion: "reduce" });
      await dock.first().hover();
      assert.equal(
        await dock
          .first()
          .evaluate((e) => (e as HTMLElement).style.getPropertyValue("--lui-zoom")),
        "",
      );
      assert.equal(
        await seg
          .first()
          .evaluate(
            (e) =>
              getComputedStyle(e.parentElement!, "::before").transitionDuration,
          ),
        "0s",
      );
      if (react) {
        await page.evaluate(() =>
          window.dispatchEvent(
            new PageTransitionEvent("pagehide", { persisted: false }),
          ),
        );
        assert.equal(await page.locator(".lui").count(), 0);
      } else {
        const result = await page.evaluate(async () => {
          const ui = await import("/long-ui/"+"vanilla/index.js") as typeof import("@long/ui/vanilla");
          const frag = ui.createUsageCapsule({ value: 0, limit: 10 });
          const missing = ui.createUsageCapsule({ value: null });
          const big = ui.createUsageCapsule({ value: 200, limit: 100 });
          const el = ui.createStatusBadge({
            state: "error",
            label: "<b>bad</b>",
          });
          document.querySelector("main")!.replaceChildren();
          return [
            frag.querySelector("strong")!.textContent,
            missing.querySelector("strong")!.textContent,
            big.style.getPropertyValue("--lui-ratio"),
            el.children.length,
            document.querySelectorAll(".lui").length,
          ];
        });
        assert.deepEqual(result, ["0", "—", "100%", 0, 0]);
      }
      assert.deepEqual(errors, []);
      console.log(
        "PASS",
        kind,
        version,
        "16 components, TS build, isolated install, selection, keyboard, reduced motion, disposal",
      );
    } finally {
      await page.close();
      server.close();
    }
  }
}
if (import.meta.main) {
  const browser = await chromium.launch();
  try {
    await consumers(browser, process.argv[2]);
  } finally {
    await browser.close();
  }
}
