import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium, type Locator } from "playwright";
import { serve, urlFor } from "../examples/vanilla/server.ts";

const browser = await chromium.launch();
const server = serve("apps/gallery/dist", 0);
await once(server, "listening");
const desktop = { width: 1440, height: 960 };
const page = await browser.newPage({
  viewport: desktop,
  reducedMotion: "no-preference",
});
page.setDefaultTimeout(5000);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
const { mouse, keyboard } = page;
const bed = page.locator(".st-bed");
const paper = bed.locator(".st-paper");
const layers = paper.locator(".ls-page > [data-layer]");
const menu = page.locator(".st-context[role=menu]");
const item = (name: RegExp) => menu.getByRole("menuitem", { name });
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const closed = () => menu.waitFor({ state: "detached" });
const shot = (name: string) =>
  page.screenshot({ path: "output/playwright/context-" + name + ".png" });

async function point(el: Locator, x = 0.5, y = 0.5) {
  const r = await el.boundingBox();
  assert(r);
  return [r.x + r.width * x, r.y + r.height * y] as const;
}

async function setup() {
  await page.goto(urlFor(server) + "/#studio");
  await button("新建空白画板").click();
  await layers.first().waitFor({ state: "detached" });
  for (const [kind, x, y] of [
    ["button", 0.17, 0.23],
    ["text", 0.4, 0.69],
    ["like", 0.83, 0.44],
  ] as const) {
    await page
      .locator("[data-item=" + kind + "]")
      .first()
      .hover();
    const [a, b] = await point(paper, x, y);
    await mouse.down();
    await mouse.move(a, b, { steps: 12 });
    await page.locator(".st-drop").waitFor();
    await mouse.up();
    await page.locator(".st-drop").waitFor({ state: "detached" });
  }
  assert.equal(await layers.count(), 3);
}

const geometry = () =>
  layers.evaluateAll((nodes) =>
    nodes.map((el) => {
      const { x, y, width } = el.getBoundingClientRect();
      return { id: el.getAttribute("data-layer")!, x, y, width };
    }),
  );
const right = (p: readonly [number, number]) =>
  mouse.click(...p, { button: "right" });
async function selected(...ids: string[]) {
  const actual = await paper
    .locator(".st-proxy")
    .getAttribute("data-selection");
  assert.deepEqual(actual?.split(" ").sort(), ids.sort());
}
async function settled() {
  await page.locator('.st-context[data-state="open"]').waitFor();
  assert.equal(await menu.count(), 1);
  assert(await menu.isVisible());
}
async function inside() {
  const r = await menu.boundingBox();
  const viewport = page.viewportSize()!;
  assert(
    r &&
      r.x >= 0 &&
      r.y >= 0 &&
      r.x + r.width <= viewport.width + 0.5 &&
      r.y + r.height <= viewport.height + 0.5,
    JSON.stringify({ r, viewport }),
  );
}

// Observe real animation frames. A mounted but stationary panel must not pass.
async function frame(state: "opening" | "closing") {
  const sample = await page.waitForFunction(
    (phase) => {
      const root = document.querySelector<HTMLElement>(".st-context");
      const drawer = root?.querySelector(".st-context-drawer");
      if (!root || !drawer || root.dataset.state !== phase) return;
      const { clipPath, transform } = getComputedStyle(drawer);
      const matrix = new DOMMatrixReadOnly(
        transform === "none" ? undefined : transform,
      );
      const offset = Math.hypot(matrix.m41, matrix.m42);
      // Negative insets expose the shadow even after the panel is fully open.
      const inset = Math.max(
        ...Array.from(clipPath.matchAll(/(-?[\d.]+)%/g), (m) => Number(m[1])),
      );
      if (offset > 0.01 && inset > 1 && inset < 99)
        return {
          clipPath,
          offset,
          inert: root.inert,
          pointer: getComputedStyle(root).pointerEvents,
          seq: Number(root.dataset.openSeq),
        };
    },
    state,
    { timeout: 2000 },
  );
  const result = await sample.jsonValue();
  assert(result);
  console.log(state, result);
  return result;
}

async function motion() {
  const first = await point(layers.first());
  const last = await point(layers.last());
  const before = await geometry();
  await right(first);
  const opening = await frame("opening");
  await settled();
  await keyboard.press("Escape");
  const closing = await frame("closing");
  assert.equal(closing.seq, opening.seq);
  assert(closing.inert);
  assert.equal(closing.pointer, "none");
  await right(last);
  await settled();
  assert(Number(await menu.getAttribute("data-open-seq")) > opening.seq);
  await selected(before[2].id);
  await mouse.click(1, 1); // Outside the canvas, not just outside the panel.
  await closed();
  await right(first);
  await mouse.click(...(await point(paper, 0.06, 0.84)));
  await closed();
  assert.deepEqual(await geometry(), before);
  console.log("PASS interrupted close, retarget and outside clicks");
}

async function actions() {
  const before = await geometry();
  const [a, b, c] = before;
  const [first, second, last] = await Promise.all(
    [0, 1, 2].map((i) => point(layers.nth(i))),
  );
  await right(last);
  await settled();
  await item(/^锁定/).click();
  await closed();
  await right(first);
  await right(last);
  await settled();
  assert(await item(/^删除/).isDisabled());
  assert(await item(/^解锁/).isVisible());
  await right(first);
  await settled();
  await selected(a.id);
  assert(await item(/^删除/).isEnabled());
  await item(/^删除/).click();
  await closed();
  assert.deepEqual(await geometry(), [b, c]);
  await keyboard.press("Control+z");
  assert.deepEqual(await geometry(), before);

  await right(last);
  await settled();
  await item(/^解锁/).click();
  await closed();
  await mouse.click(...first);
  await keyboard.down("Control");
  await mouse.click(...second);
  await keyboard.up("Control");
  await selected(a.id, b.id);
  assert(await button("选区水平等距").isDisabled());
  await right(first);
  await settled();
  await selected(a.id, b.id);
  await item(/^删除/).click();
  await closed();
  assert.deepEqual(await geometry(), [c]);
  await keyboard.press("Control+z");
  assert.deepEqual(await geometry(), before);
  await selected(a.id, b.id);
  await button("选区左对齐").click();
  const aligned = await geometry();
  assert.equal(aligned[1].x, a.x);
  assert.deepEqual([aligned[0], aligned[2]], [a, c]);
  await keyboard.press("Control+z");
  assert.deepEqual(await geometry(), before);
  await keyboard.press("Control+a");
  await selected(a.id, b.id, c.id);
  await button("更多选区操作").click();
  await settled();
  await item(/^编组/).waitFor();
  await keyboard.press("Escape");
  await closed();
  await selected(a.id, b.id, c.id);
  await button("选区水平等距").click();
  const [left, mid, end] = await geometry();
  assert.deepEqual([left, end], [a, c]);
  assert(
    Math.abs(mid.x - b.x) > 5 &&
      Math.abs(mid.x - left.x - left.width - (end.x - mid.x - mid.width)) < 1,
  );
  await keyboard.press("Control+z");
  assert.deepEqual(await geometry(), before);
  console.log(
    "PASS rapid retarget, lock, single and multi-delete, undo, alignment and equal gaps",
  );
}

async function edges() {
  await mouse.click(...(await point(paper, 0.06, 0.84)));
  for (const { width, height } of [desktop, { width: 320, height: 360 }]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    // Header, sidebars and docks cover the absolute viewport corners. Deliver
    // their coordinates to the real canvas handler without moving those panels.
    const anchors =
      width === desktop.width ? [1, width - 1] : [1, width / 2, width - 1];
    for (const clientX of anchors)
      for (const clientY of [1, height - 1]) {
        await bed.evaluate(
          (el, coords) => {
            el.dispatchEvent(
              new PointerEvent("contextmenu", {
                bubbles: true,
                cancelable: true,
                button: 2,
                ...coords,
              }),
            );
          },
          { clientX, clientY },
        );
        await settled();
        await inside();
        const align = clientY === 1 ? "down" : "up";
        const direction =
          clientX === width / 2 ? align : clientX === 1 ? "right" : "left";
        assert.equal(await menu.getAttribute("data-dir"), direction);
        assert.equal(await menu.getAttribute("data-align"), align);
        if (clientX !== width / 2)
          assert.equal(await menu.getAttribute("data-side"), direction);
        assert(await item(/^新建容器/).isVisible());
        await keyboard.press("Escape");
        await closed();
      }
  }
  await right(await point(layers.first()));
  await settled();
  await inside();
  await shot("narrow");
  const original = await geometry();
  for (const [key, name] of [
    ["End", /^删除/],
    ["Home", /^复制/],
  ] as const) {
    await keyboard.press(key);
    const visibleFocus = await item(name).evaluate((el) => {
      const row = el.getBoundingClientRect();
      const list = el.closest(".st-context-body")!.getBoundingClientRect();
      return (
        document.activeElement === el &&
        row.top >= list.top - 0.5 &&
        row.bottom <= list.bottom + 0.5
      );
    });
    assert(visibleFocus, key + " 应将焦点项滚动到菜单可见范围内");
  }
  await item(/^删除/).click();
  await closed();
  assert.deepEqual(await geometry(), original.slice(1));
  await keyboard.press("Control+z");
  assert.deepEqual(await geometry(), original);
  console.log(
    "PASS desktop and narrow viewport corners, scroll to delete and undo",
  );
}

async function reduced() {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await right(await point(layers.nth(1)));
  assert.equal(await menu.getAttribute("data-state"), "open");
  assert.equal(
    await menu.evaluate(
      (el) =>
        el
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === "running").length,
    ),
    0,
  );
  await keyboard.press("Escape");
  assert.equal(await menu.count(), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  console.log("PASS reduced motion opens and unmounts immediately");
}

try {
  await setup();
  await motion();
  await actions();
  await reduced();
  await edges();
  assert.deepEqual(errors, []);
} catch (error) {
  await shot("failure").catch(() => {});
  throw error;
} finally {
  await browser.close();
  server.close();
}
