import assert from "node:assert/strict";
import { once } from "node:events";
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
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
const click = (name: string) =>
  page.getByRole("button", { name, exact: true }).click();
const paper = page.locator(".st-paper");
const scene = paper.locator(".ls-page");
const named = (name: string) => scene.locator('[data-name="' + name + '"]');
const tile = (item: string) =>
  page.locator('[data-item="' + item + '"]').first();
const mouse = page.mouse;

async function blank() {
  await click("新建空白画板");
  await scene.locator(".ls-layer").first().waitFor({ state: "detached" });
}
async function box(target: Locator) {
  const r = await target.boundingBox();
  assert(r);
  return r;
}
async function point(target: Locator, x = 0.5, y = 0.5) {
  const r = await box(target);
  return [r.x + x * r.width, r.y + y * r.height] as const;
}
async function drop(source: Locator, target: Locator, x: number, y: number) {
  await source.hover();
  const [a, b] = await point(target, x, y);
  await mouse.down();
  await mouse.move(a, b, { steps: 12 });
  await mouse.move(a, b);
  await page.locator(".st-drop").waitFor();
  await mouse.up();
  await page.locator(".st-drop").waitFor({ state: "detached" });
}
async function resize(target: Locator, w: number, h: number) {
  // Click the padding, away from the children and resize controls.
  await mouse.click(...(await point(paper, 0.05, 0.05)));
  const r = await box(target);
  await mouse.click(r.x + r.width * 0.3, r.y + 3);
  assert.equal(
    await paper.locator(".st-proxy").getAttribute("data-selection"),
    await target.getAttribute("data-layer"),
  );
  const scale = (await box(paper)).width / 1440;
  const [x, y] = await point(page.locator(".moveable-se"));
  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x + w * scale - r.width, y + h * scale - r.height, {
    steps: 14,
  });
  await mouse.up();
  const after = await box(target);
  assert(
    Math.abs(after.width / scale - w) < 12 &&
      Math.abs(after.height / scale - h) < 12,
    "容器尺寸未随拖拽改变",
  );
}

// Measure the rendered children in board coordinates, independent of zoom.
async function layout(target: Locator) {
  await target.waitFor();
  const { width, height, nodes } = await target.evaluate(
    (root: HTMLElement) => {
      const r = root.getBoundingClientRect();
      const scale = r.width / root.offsetWidth;
      const px = (v: number) => Math.round(v / scale);
      const nodes = Array.from(
        root.querySelectorAll<HTMLElement>(".ls-layer"),
        (el) => {
          const b = el.getBoundingClientRect();
          return {
            name: el.dataset.name!,
            x: px(b.x - r.x),
            y: px(b.y - r.y),
            w: px(b.width),
            h: px(b.height),
          };
        },
      );
      return { width: root.offsetWidth, height: root.offsetHeight, nodes };
    },
  );
  for (const [i, a] of nodes.entries()) {
    assert(
      a.w > 0 &&
        a.h > 0 &&
        a.x >= -1 &&
        a.y >= -1 &&
        a.x + a.w <= width + 1 &&
        a.y + a.h <= height + 1,
      a.name + " 越界或不可见",
    );
    for (const b of nodes.slice(i + 1)) {
      assert(
        a.x + a.w <= b.x + 1 ||
          b.x + b.w <= a.x + 1 ||
          a.y + a.h <= b.y + 1 ||
          b.y + b.h <= a.y + 1,
        a.name + " 和 " + b.name + " 重叠",
      );
    }
  }
  return nodes;
}
async function line(target: Locator, axis: "x" | "y", names: string[]) {
  const nodes = (await layout(target)).sort((a, b) => a[axis] - b[axis]);
  assert.deepEqual(
    nodes.map((n) => n.name),
    names,
  );
  const [cross, size] =
    axis === "x" ? (["y", "h"] as const) : (["x", "w"] as const);
  assert(
    Math.max(...nodes.map((n) => n[cross])) <
      Math.min(...nodes.map((n) => n[cross] + n[size])),
    "子项未排成一行或一列",
  );
  return nodes;
}

async function container() {
  await blank();
  await drop(
    page.locator(".st-basic-item").filter({ hasText: "容器" }),
    paper,
    0.36,
    0.37,
  );
  const frame = paper.locator('.ls-page > [data-kind="frame"]');
  await click("属性");
  await page.locator(".st-inspector").getByLabel("自动排列", { exact: true }).check();
  await resize(frame, 660, 200);
  const names = ["按钮", "文字", "收藏按钮"];
  for (const key of ["button", "text", "like"])
    await drop(tile(key), frame, 0.96, 0.9);
  await line(frame, "x", names);
  await resize(frame, 210, 510);
  await line(frame, "y", names);
  await resize(frame, 660, 200);
  const [left, , right] = await line(frame, "x", names);

  const middle = named(names[1]);
  await mouse.click(...(await point(middle)));
  assert.equal(
    await paper.locator(".st-proxy").getAttribute("data-selection"),
    await middle.getAttribute("data-layer"),
  );
  await page.keyboard.press("Delete");
  const remaining = [names[0], names[2]];
  const after = await line(frame, "x", remaining);
  assert(
    after[1].x - after[0].x - after[0].w < right.x - left.x - left.w,
    "删除后未收起空位",
  );
  await page
    .locator(".st-save[data-state=已保存]")
    .waitFor({ state: "attached" });
  await page.reload();
  assert.deepEqual(await line(frame, "x", remaining), after);
  console.log("PASS frame drop, responsive row/column, delete and reload");
}

async function selected(...names: string[]) {
  const outlines = paper.locator(".st-outline");
  assert.equal(await outlines.count(), names.length);
  const boxes = await Promise.all((await outlines.all()).map(box));
  for (const name of names) {
    const r = await box(named(name));
    assert(
      boxes.some(
        (b) =>
          Math.abs(b.x - r.x) < 2 &&
          Math.abs(b.y - r.y) < 2 &&
          Math.abs(b.width - r.width) < 2 &&
          Math.abs(b.height - r.height) < 2,
      ),
      name + " 未显示选中描边",
    );
  }
}

async function multiSelect() {
  await blank();
  await drop(tile("button"), paper, 0.17, 0.23);
  await drop(tile("text"), paper, 0.4, 0.69);
  await drop(tile("like"), paper, 0.83, 0.44);
  const original = await layout(scene);
  const names = ["按钮", "文字", "收藏按钮"];
  assert.deepEqual(
    original.map((n) => n.name),
    names,
  );
  const pick = async (name: string) =>
    mouse.click(...(await point(named(name))));
  await mouse.click(...(await point(paper, 0.05, 0.05)));
  await click("多选工具");
  await pick(names[0]);
  await pick(names[1]);
  await selected(names[0], names[1]);
  await pick(names[2]);
  await selected(...names);

  const checkHistory = async (action: string) => {
    const changed = await layout(scene);
    assert.notDeepEqual(changed, original);
    await selected(...names);
    // Repeating an already applied command must not consume another undo.
    await click(action);
    await page.keyboard.press("Control+z");
    assert.deepEqual(await layout(scene), original);
    await selected(...names);
    await page.keyboard.press("Control+y");
    assert.deepEqual(await layout(scene), changed);
    await selected(...names);
    await page.keyboard.press("Control+z");
    assert.deepEqual(await layout(scene), original);
  };
  for (const [action, axis] of [
    ["左对齐", "x"],
    ["顶对齐", "y"],
  ] as const) {
    await click(action);
    const edge = Math.min(...original.map((n) => n[axis]));
    assert.deepEqual(
      await layout(scene),
      original.map((n) => ({ ...n, [axis]: edge })),
    );
    await checkHistory(action);
  }
  const [a, b, c] = original;
  const gap = (c.x - a.x - a.w - b.w) / 2;
  const expected = a.x + a.w + gap;
  assert(Math.abs(expected - b.x) > 25, "初始间距应明显不等");
  await click("水平等距");
  const [first, middle, last] = await layout(scene);
  assert.deepEqual([first, last], [a, c]);
  assert.deepEqual({ ...middle, x: b.x }, b);
  assert(Math.abs(middle.x - expected) <= 1, "未按可见边缘等距");
  await checkHistory("水平等距");
  await click("垂直等距");
  const [upper, lower, inner] = await layout(scene);
  assert.deepEqual([upper, lower], [a, b]);
  assert.deepEqual({ ...inner, y: c.y }, c);
  assert(Math.abs(inner.y - (a.y + a.h + b.y - c.h) / 2) <= 1);
  await checkHistory("垂直等距");

  await click("选择工具");
  await mouse.click(...(await point(paper, 0.05, 0.05)));
  await pick(names[0]);
  await page.keyboard.down("Shift");
  await pick(names[2]);
  await page.keyboard.up("Shift");
  await selected(names[0], names[2]);
  await mouse.move(...(await point(paper, 0.05, 0.09)));
  await mouse.down();
  const [x, y] = await point(paper, 0.61, 0.82);
  await mouse.move(x, y, { steps: 10 });
  await mouse.up();
  await selected(names[0], names[1]);
  assert.deepEqual(await layout(scene), original);
  await page.keyboard.press("Control+a");
  await click("拼成自适应容器");
  const packed = named("自适应组合");
  await line(packed, "x", names);
  await click("属性");
  const width = page.locator(".st-inspector").getByLabel("宽", { exact: true });
  await width.fill("230");
  await width.blur();
  await line(packed, "y", names);
  await page.keyboard.press("Control+z");
  await line(packed, "x", names);
  await page.keyboard.press("Control+z");
  assert.deepEqual(await layout(scene), original);
  console.log(
    "PASS multi-select, alignment, equal gaps, undo, Shift, marquee and adaptive group",
  );
}

async function card() {
  await blank();
  await drop(tile("confirm"), paper, 0.38, 0.32);
  const target = named("确认弹窗");
  const before = await box(target);
  assert(before.width > before.height);
  const names = (await layout(target)).map((n) => n.name);
  assert.equal(names.length, 5);
  await drop(tile("like"), target, 0.5, 0.92);
  assert.deepEqual(
    (await layout(target)).map((n) => n.name).sort(),
    [...names, "收藏按钮"].sort(),
  );
  console.log("PASS modal nested drop");
}

async function ctrlSelectAndContextDelete() {
  await blank();
  await drop(tile("button"), paper, 0.17, 0.23);
  await drop(tile("text"), paper, 0.4, 0.69);
  await drop(tile("like"), paper, 0.83, 0.44);
  const original = await layout(scene);
  const names = ["按钮", "文字", "收藏按钮"];
  assert.deepEqual(
    original.map((n) => n.name),
    names,
  );
  const layerId = async (name: string) => {
    const id = await named(name).getAttribute("data-layer");
    assert(id);
    return id;
  };
  const [btnId, txtId, likeId] = await Promise.all(names.map(layerId));
  const pick = async (name: string) =>
    mouse.click(...(await point(named(name))));
  const ctrlPick = async (name: string) => {
    await page.keyboard.down("Control");
    await pick(name);
    await page.keyboard.up("Control");
  };
  const rightClick = async (name: string) =>
    mouse.click(...(await point(named(name))), { button: "right" });
  const selection = async () =>
    (await paper.locator(".st-proxy").count())
      ? (await paper.locator(".st-proxy").getAttribute("data-selection")) ?? ""
      : "";
  const ctxMenu = page.locator(".st-context");
  const ctxDelete = ctxMenu.getByRole("menuitem", { name: /^删除/ });

  // Normal single select, Ctrl add, Ctrl toggle deselect
  await mouse.click(...(await point(paper, 0.05, 0.05)));
  await pick(names[0]);
  assert.equal(await selection(), btnId);
  assert.equal(await paper.locator(".st-outline").count(), 0);

  await ctrlPick(names[1]);
  await selected(names[0], names[1]);
  await ctrlPick(names[2]);
  await selected(...names);

  await ctrlPick(names[1]);
  await selected(names[0], names[2]);
  await ctrlPick(names[2]);
  assert.equal(await selection(), btnId);
  assert.equal(await paper.locator(".st-outline").count(), 0);
  await ctrlPick(names[0]);
  assert.equal(await selection(), "");
  await ctrlPick(names[0]);
  assert.equal(await selection(), btnId);

  // Multi-drag preserves multi-select; plain click on selected item collapses to single select
  await ctrlPick(names[1]);
  await selected(names[0], names[1]);
  const [bx, by] = await point(named(names[0]));
  await mouse.move(bx, by);
  await mouse.down();
  await mouse.move(bx + 42, by + 24, { steps: 8 });
  await mouse.up();
  const moved = await layout(scene);
  assert(moved[0].x > original[0].x + 15 && moved[1].x > original[1].x + 15, "多选拖拽应同时移动所有选中项");
  await page.keyboard.press("Control+z");
  assert.deepEqual(await layout(scene), original);
  await pick(names[0]);
  assert.equal(await selection(), btnId);
  assert.equal(await paper.locator(".st-outline").count(), 0);

  // Right-click on already-selected component keeps multi-select and deletes batch, with undo
  await ctrlPick(names[1]);
  await selected(names[0], names[1]);
  await rightClick(names[0]);
  await ctxMenu.waitFor();
  await selected(names[0], names[1]);
  await ctxDelete.click();
  assert.deepEqual(
    (await layout(scene)).map((n) => n.name),
    [names[2]],
  );
  await page.keyboard.press("Control+z");
  assert.deepEqual(await layout(scene), original);
  await selected(names[0], names[1]);

  // Right-click on unselected component targets only that component, with undo
  await rightClick(names[2]);
  await ctxMenu.waitFor();
  assert.equal(await selection(), likeId);
  assert.equal(await paper.locator(".st-outline").count(), 0);
  await ctxDelete.click();
  assert.deepEqual(
    (await layout(scene)).map((n) => n.name),
    [names[0], names[1]],
  );
  await page.keyboard.press("Control+z");
  assert.deepEqual(await layout(scene), original);

  // QuickTools floating bar delete works for single and multi-select, with undo
  await pick(names[0]);
  await click("删除选区");
  assert.deepEqual(
    (await layout(scene)).map((n) => n.name),
    [names[1], names[2]],
  );
  await page.keyboard.press("Control+z");
  assert.deepEqual(await layout(scene), original);

  await pick(names[0]);
  await ctrlPick(names[1]);
  await selected(names[0], names[1]);
  await click("删除选区");
  assert.deepEqual(
    (await layout(scene)).map((n) => n.name),
    [names[2]],
  );
  await page.keyboard.press("Control+z");
  assert.deepEqual(await layout(scene), original);

  // Locked component restrictions: right-click locked target disables delete, mixed selection only deletes unlocked
  await pick(names[2]);
  await click("锁定选区");
  await pick(names[0]);
  await ctrlPick(names[1]);
  await selected(names[0], names[1]);
  await rightClick(names[2]);
  await ctxMenu.waitFor();
  assert.equal(await selection(), "");
  assert.equal(await ctxDelete.isDisabled(), true);
  assert.equal(await ctxMenu.getByRole("menuitem", { name: "解锁" }).count(), 1);
  assert.equal((await layout(scene)).length, 3);
  await page.keyboard.press("Escape");

  await click("图层");
  const layersPanel = page.locator(".st-layers");
  const pickLayer = (name: string, add = false) =>
    layersPanel.getByRole("button", { name, exact: true }).click({ modifiers: add ? ["Control"] : [] });
  await pickLayer(names[2]);
  await pickLayer(names[0], true);
  await pickLayer(names[1], true);
  const alignLeft = page.getByRole("button", { name: "左对齐", exact: true });
  // The browser suppresses clicks on disabled buttons. On the old toolbar,
  // this also exercises the command guard before the new UI is integrated.
  await alignLeft.evaluate((button: HTMLButtonElement) => button.click());
  assert.deepEqual(await layout(scene), original);
  await page.keyboard.press("Control+z");
  const lock = layersPanel.getByRole("button", { name: "锁定" + names[2], exact: true });
  assert.equal(await lock.count(), 1, "禁止排版不应占用撤销，撤销应直接解除锁定");
  await page.keyboard.press("Control+y");
  assert.equal(await lock.count(), 0);
  await pickLayer(names[2]);
  await pickLayer(names[0], true);
  await rightClick(names[0]);
  await ctxMenu.waitFor();
  assert.equal(await ctxDelete.isDisabled(), false);
  await ctxDelete.click();
  assert.deepEqual(
    (await layout(scene)).map((n) => n.name),
    [names[1], names[2]],
  );
  await page.keyboard.press("Control+z");
  assert.deepEqual(await layout(scene), original);

  await pick(names[1]);
  await rightClick(names[2]);
  await ctxMenu.waitFor();
  assert.equal(await ctxDelete.isDisabled(), true);
  await ctxMenu.getByRole("menuitem", { name: "解锁" }).click();
  await pick(names[2]);
  assert.equal(await selection(), likeId);
  await click("组件");
  assert.equal(txtId.length > 0, true);
  console.log(
    "PASS Ctrl multi-select, toggle, single-click collapse, right-click & quick-bar delete, undo and lock constraints",
  );
}

try {
  await page.goto(urlFor(server) + "/#studio");
  await container();
  await multiSelect();
  await ctrlSelectAndContextDelete();
  await card();
  assert.deepEqual(errors, []);
} catch (error) {
  await page
    .screenshot({ path: "output/playwright/blocks-check-failure.png" })
    .catch(() => {});
  throw error;
} finally {
  await browser.close();
  server.close();
}
