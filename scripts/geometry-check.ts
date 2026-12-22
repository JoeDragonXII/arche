import assert from "node:assert/strict";
import { createServer } from "vite";

// Load the same TypeScript modules as Studio without launching a preview server.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = (name: string) =>
    server.ssrLoadModule("/apps/gallery/src/studio/" + name + ".ts");
  const { snapMove, stops } = await load("guides");
  const { blank, layer } = await load("catalog");
  const { align, frameAt } = await load("tree");
  const { reflow } = await load("flow");
  const make = (x: number, y: number, w = 100, h = 50) =>
    layer("frame", { x, y, w, h });
  const doc = blank();
  doc.layers = [
    make(100, 100),
    make(230, 100),
    { ...make(300, 100), hidden: true },
  ];
  const area = make(0, 100);
  const move = (x: number, scale = 1) =>
    snapMove(area, x, 0, stops(doc, undefined, [], scale));
  assert.equal(move(355).dx, 360);
  assert.equal(move(356, 2).dx, 356);
  assert.deepEqual(
    move(356).lines.gaps.map((gap: { w: number }) => gap.w),
    [30, 30],
  );
  assert.equal(move(-28).dx, -30);
  doc.layers = [make(100, 100), make(360, 100)];
  assert.equal(move(232).dx, 230);
  doc.layers = [make(100, 100), make(100, 180)];
  assert.equal(snapMove(area, 100, 158, stops(doc, undefined, [], 1)).dy, 160);
  doc.layers = [make(100, 100), make(250, 100, 80, 70)];
  const ids = doc.layers.map((n: { id: string }) => n.id);
  const widths = (board: { layers: { w: number }[] }) =>
    board.layers.map((n) => n.w);
  assert.deepEqual(widths(align(doc, ids, "width")), [100, 100]);
  assert.deepEqual(
    align(doc, ids, "height").layers.map((n: { h: number }) => n.h),
    [70, 70],
  );
  assert.equal(frameAt(doc, { x: 101, y: 105 }), undefined);
  assert.equal(frameAt(doc, { x: 110, y: 110 }).id, ids[0]);
  const parent = layer("frame", {
    flow: "auto",
    layout: "wrap",
    w: 180,
    h: 420,
  });
  doc.layers = [
    parent,
    layer("input", { parent: parent.id }),
    layer("button", { parent: parent.id }),
  ];
  const narrow = reflow(doc);
  assert.deepEqual(widths(narrow), [180, 148, 148]);
  narrow.layers[0].w = 760;
  assert.deepEqual(widths(reflow(narrow)), [760, 320, 164]);
  console.log(
    "PASS equal distances, zoom, equal sizes, nesting margins and adaptive controls",
  );
} finally {
  await server.close();
}
