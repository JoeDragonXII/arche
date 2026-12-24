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
  const { blank, layer, effectDefaults } = await load("catalog");
  const { effectNames, readBoard } = await load("schema");
  const { motions } = await load("description");
  assert.deepEqual(Object.keys(effectDefaults).sort(), [...effectNames].sort());
  for (const name of effectNames) {
    const defaults = effectDefaults[name];
    const board = (options: unknown) => ({
      ...blank(), layers: [layer("frame", {effects: {[name]:options}})]
    });
    const saved = JSON.parse(JSON.stringify(board(defaults)));
    const node = readBoard(saved).layers[0];
    assert.deepEqual(node.effects[name], defaults);
    const descriptions = motions(node);
    assert.equal(descriptions.length, 1, name);
    assert.ok(descriptions[0].includes(name), name + " was mislabeled in the AI handoff");
    assert.doesNotMatch(descriptions[0], /undefined|NaN/);
    assert.deepEqual(motions(readBoard(board({...defaults, enabled:false})).layers[0]), []);
    if ("intensity" in defaults) {
      for (const intensity of [-0.01, 1.01]) {
        assert.throws(() => readBoard(board({...defaults,intensity})), /intensity/);
      }
    }
  }
  console.log("PASS effect defaults, round trip, disabled effects, bounds and AI descriptions",effectNames.length);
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
