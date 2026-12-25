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
  const { align, frameAt, layoutSelection } = await load("tree");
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
  {
    const frame = make(81, 42, 600, 500);
    const a = { ...make(10, 118, 40, 30), parent: frame.id };
    const b = { ...make(90, 20, 60, 50), parent: frame.id };
    const c = { ...make(330, 300, 20, 40), parent: frame.id };
    const other = make(40, 120);
    const board = { ...doc, layers: [frame, c, other, a, b] };
    const original = structuredClone(board);
    const selection = [b.id, c.id, a.id];
    // Bounds [10,350] × [20,340], center (180,180). Gaps 110 and 100.
    for (const [action, axis, av, bv, cv] of [
      ["left", "x", 10, 10, 10],
      ["center", "x", 160, 150, 170],
      ["right", "x", 310, 290, 330],
      ["top", "y", 20, 20, 20],
      ["middle", "y", 165, 155, 160],
      ["bottom", "y", 310, 290, 300],
      ["space-x", "x", 10, 160, 330],
      ["space-y", "y", 170, 20, 300],
    ] as const) {
      const result = align(board, selection, action);
      assert.deepEqual(result.layers, [
        frame, { ...c, [axis]: cv }, other, { ...a, [axis]: av }, { ...b, [axis]: bv },
      ], action);
      assert.equal(align(result, selection, action), result, action + " repeated");
      assert.deepEqual(board, original);
    }
    const pair = [b.id, a.id];
    assert.equal(align(board, pair, "right").layers[3].x, 110);
    assert.equal(align(board, pair, "space-y"), board);
    assert.match(layoutSelection(board, pair).reasons["space-y"], /3/);
    assert.equal(align(board, [a.id], "right").layers[3].x, 560);

    // With 0.1 px precision these centers must differ by 0.05 px.
    const decimal = { ...board, layers: [frame,
      { ...a, x: 10, y: 10, w: 60, h: 60 },
      { ...b, x: 110, y: 110, w: 40.1, h: 40.1 },
    ] };
    for (const [action, axis] of [["center", "x"], ["middle", "y"]] as const) {
      const once = align(decimal, pair, action);
      assert.equal(once.layers[1][axis], 50.1);
      assert.equal(once.layers[2][axis], 60);
      assert.equal(align(once, pair, action), once, action + " rounding drift");
    }

    // Equal x coordinates use layer order b then d. Free space 200 / 3.
    const d = { ...make(90, 200, 20, 30), parent: frame.id };
    const tied = { ...board, layers: [...board.layers, d] };
    for (const order of [[d.id, ...selection], [...selection, d.id]]) {
      const result = align(tied, order, "space-x");
      assert.deepEqual(result.layers, [frame, c, other, a, { ...b, x: 116.7 }, { ...d, x: 243.3 }]);
      assert.equal(align(result, order, "space-x"), result);
    }
    const tight = { ...board, layers: [frame, a, b, { ...c, x: 110 }] };
    assert.equal(align(tight, selection, "space-x").layers[2].x, 50);
    const cramped = { ...board, layers: [frame, a, b, { ...c, x: 109.9 }] };
    const state = layoutSelection(cramped, selection);
    assert.equal(state.actions["space-x"], false);
    assert.match(state.reasons["space-x"], /水平空间不足/);
    assert.equal(align(cramped, selection, "space-x"), cramped);
    assert.equal(state.actions["space-y"], true);
    assert.equal(state.reasons["space-y"], undefined);
    const fill = { ...board, layers: [frame, a, { ...b, widthMode: "fill" }, c] };
    assert.equal(align(fill, selection, "left"), fill);
    assert.equal(layoutSelection(fill, selection).actions.top, true);

    for (const [layers, keys] of [
      [board.layers, []], [board.layers, [...pair, "missing"]],
      [board.layers, [...pair, a.id]], [board.layers, [...pair, frame.id]],
      [board.layers, [...pair, other.id]], [board.layers.slice(1), selection],
      [[frame, a, b, { ...c, locked: true }], selection],
      [[frame, a, b, { ...c, hidden: true }], selection],
      [[{ ...frame, hidden: true }, a, b, c], selection],
      [[{ ...frame, locked: true }, a, b, c], selection],
      [[{ ...frame, flow: "row" }, a, b, c], selection],
    ]) {
      const invalid = { ...board, layers };
      const { actions, reasons } = layoutSelection(invalid, keys);
      for (const key of Object.keys(actions)) {
        assert.equal(actions[key], false);
        assert.ok(reasons[key]);
        assert.equal(align(invalid, keys, key), invalid);
      }
    }
    assert.ok(Object.values(layoutSelection(board, selection, true).actions).every(v => !v));
    console.log("PASS selection bounds, stable distribution, guards and no-op identity");
  }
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
  const flex=layer('frame',{flow:'row',padding:10,gap:10,w:600,h:80})
  const fixed=layer('button',{parent:flex.id,widthMode:'fixed',w:100})
  const fill=()=>layer('input',{parent:flex.id,widthMode:'fill',heightMode:'fill'})
  const flexed=reflow({...doc,layers:[flex,fixed,fill(),fill()]})
  assert.deepEqual(widths(flexed),[600,100,230,230])
  assert.equal(flexed.layers[2].h,60)
  const hugged=reflow({...doc,layers:[{...flex,widthMode:'hug'},fixed,layer('button',{parent:flex.id,widthMode:'fill',w:120})]})
  assert.equal(hugged.layers[0].w,250)
  assert.deepEqual(reflow(hugged),hugged)
  const free=layer('frame',{widthMode:'hug',heightMode:'hug',padding:12})
  const nested=layer('frame',{parent:free.id,widthMode:'fill',heightMode:'fill',x:8,y:8,w:80,h:80})
  const stable=reflow({...doc,layers:[free,nested]})
  assert.equal(stable.layers[0].w,100)
  assert.deepEqual(reflow(stable),stable)
  const {vacant}=await load('placement')
  const areaForClicks=make(0,0,240,130)
  const first=make(0,0,100,50)
  assert.deepEqual(vacant(areaForClicks,first,[first],first),{x:116,y:0})
  const right=make(116,0,100,50)
  assert.deepEqual(vacant(areaForClicks,right,[first,right],right),{x:116,y:66})
  assert.equal(vacant(first,first,[first]),undefined)
  const grid=layer('frame',{flow:'auto',layout:'wrap',w:640,h:80,padding:10,gap:10})
  const cards=[0,1,2].map(()=>layer('frame',{parent:grid.id,w:200,h:80}))
  const rows=(w:number)=>reflow({...doc,layers:[{...grid,w},...cards]}).layers.slice(1).map((n:{y:number})=>n.y)
  assert.deepEqual(rows(640),[10,10,10])
  assert.deepEqual(rows(440),[10,10,100])
  assert.deepEqual(rows(230),[10,100,190])
  const cells=[...cards,layer('frame',{parent:grid.id,w:200,h:80})]
  const explicit=(w:number)=>reflow({...doc,layers:[{...grid,flow:'grid',columns:3,w},...cells]})
  const wide=explicit(640)
  assert.deepEqual(widths(wide),[640,200,200,200,200])
  assert.equal(wide.layers[4].x,10)
  assert.equal(wide.layers[4].y,100)
  assert.deepEqual(reflow(wide),wide)
  assert.deepEqual(widths(explicit(440)),[440,205,205,205,205])
  assert.equal(explicit(230).layers[4].y,280)
  console.log(
    "PASS equal distances, zoom, equal sizes, nesting margins and adaptive controls",
  );
} finally {
  await server.close();
}
