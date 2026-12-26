import {grid,cardRow,flexible,intrinsic,tracks} from './sizing'
import type { Board, Layer, Rect, XY } from "./schema";
import { absolute, children, clamp, round } from "./tree";
import { minimum } from "./catalog";
import { compose } from "./composition";

type Box = Rect & { font?: number };
type Size = Pick<Rect, "w" | "h">;
type Arrangement = Size & { boxes: Map<string, Box> };

// Decide from the user's rectangle, never from the height that content added.
function stackCards(parent: Layer, items: Layer[]) {
  return !parent.layout && parent.flow === "auto" && items.length > 1 &&
    items.every(n => n.kind === "frame" && !n.divider) &&
    items.reduce((sum,n)=>sum+(n.basis?.w ?? n.w),16)+(items.length-1)*(parent.gap??6)>(parent.flowSize?.w ?? parent.w);
}

export function vertical(n: Layer, doc?: Board) {
  if (doc && n.flow === "auto" && !n.layout && stackCards(n,children(doc,n.id).filter(c=>!c.hidden))) return true;
  const box = n.flowSize ?? n;
  return n.flow === "column" || (n.flow === "auto" && box.h > box.w);
}
const dim = (value: number) => clamp(round(value), 1, 16000);
function natural(n: Layer): Layer {
  return { ...n, ...n.flowSize, ...n.basis, flowSize: undefined };
}

// Toolbars stay on one track. Flexible spaces divide navigation and actions.
function rail(parent: Layer, items: Layer[]): Arrangement {
  const column = vertical(parent);
  const along = column ? "h" : "w",
    across = column ? "w" : "h";
  const pad = 8,
    gutter = parent.gap ?? 6;
  const length = (n: Layer) => (n.divider ? 1 : n[along]);
  const breadth = (n: Layer) => (n.divider ? Math.max(n.w, n.h) : n[across]);
  const total = items.reduce((s, n) => s + length(n), 0);
  const widest = Math.max(0, ...items.map(breadth));
  const gaps = Math.max(0, items.length - 1);
  const main = Math.max(total + gaps * gutter + 2 * pad, parent[along]);
  const cross = Math.max(widest + 2 * pad, parent[across]);
  const spacer = (n: Layer, i: number) => !column && i > 0 && n.spacerBefore;
  const count = items.filter(spacer).length;
  const edge = clamp((cross - widest) / 2, pad, 22);
  const available = main - total - 2 * edge;
  const gap =
    parent.gap ?? clamp(available / Math.max(gaps, 1), gutter, count ? 12 : 24);
  const extra = Math.max(0, available - gap * gaps);
  let cursor = Math.max(
    pad,
    (main - total - gap * gaps - (count ? extra : 0)) / 2,
  );
  const boxes = new Map<string, Box>();
  items.forEach((n, i) => {
    if (spacer(n, i)) cursor += extra / count;
    const middle = (cross - breadth(n)) / 2;
    boxes.set(
      n.id,
      column
        ? { x: middle, y: cursor, w: breadth(n), h: length(n) }
        : { x: cursor, y: middle, w: length(n), h: breadth(n) },
    );
    cursor += length(n) + gap;
  });
  return { w: column ? cross : main, h: column ? main : cross, boxes };
}

const fills = new Set([
  "MapCard",
  "PhotoMap",
  "PhotoCompare",
  "MetricCard",
  "ActivityHeatmap",
  "PhotoStack",
  "SeatPicker",
]);
type Measure = (n: Layer, box: Box) => Layer;

// A single visual fills the frame. Adding siblings restores its intrinsic
// size. Measure nested blocks at their assigned width before packing the row.
function wrap(
  parent: Layer,
  items: Layer[],
  measure: Measure,
  base?: Arrangement,
): Arrangement {
  const boxes = base?.boxes ?? new Map<string, Box>();
  const gap = parent.gap ?? 12,
    pad = 16;
  let w = Math.max(base?.w ?? 0, parent.w);
  const width = w - 2 * pad;
  const column = vertical(parent);
  const solo = items.length === 1 && !base && parent.flow === "auto";
  const rows: { items: Layer[]; w: number; h: number }[] = [];
  for (const item of items) {
    const min = minimum(item.kind);
    if (solo && fills.has(item.kind)) {
      const size = { w: Math.max(w, min.w), h: Math.max(parent.h, min.h) };
      boxes.set(item.id, { x: 0, y: 0, ...size });
      return { ...size, boxes };
    }
    let n = item;
    if (solo && n.kind === "StatusOrb") {
      const d = dim(Math.min(w, parent.h) / 2);
      n = { ...n, w: d, h: d };
    } else if (n.kind === "text") {
      const textW = Math.max(Math.min(n.w, width), n.font * 2);
      const count = n.text
        .split("\n")
        .reduce(
          (sum, line) =>
            sum +
            Math.max(
              1,
              Math.ceil(
                ([...line].reduce(
                  (t, c) => t + (c.charCodeAt(0) > 255 ? 1 : 0.6),
                  0,
                ) *
                  n.font) /
                  textW,
              ),
            ),
          0,
        );
      n = {
        ...n,
        w: textW,
        h: Math.max(n.h, Math.ceil(count * n.font * 1.32)),
      };
    } else if (n.flow) {
      n = measure(n, { ...n, w: Math.min(n.w, Math.max(72, width)) });
    } else if (n.kind === "input" || n.kind === "button") {
      // Controls keep their tap height when a narrow column constrains them.
      const floor = n.kind === "button" ? 64 : min.w;
      const controlW = Math.min(n.w, Math.max(floor, width));
      n = { ...n, w: controlW };
    } else if (n.kind !== "frame" && n.w > width) {
      const available = Math.max(min.w, width);
      n = { ...n, w: available, h: Math.max(min.h, (n.h * available) / n.w) };
    }
    let row = rows.at(-1);
    if (
      !row ||
      column ||
      (parent.flow === "auto" && row.w + gap + n.w > width)
    ) {
      row = { items: [], w: 0, h: 0 };
      rows.push(row);
    }
    row.w += (row.items.length ? gap : 0) + n.w;
    row.h = Math.max(row.h, n.h);
    row.items.push(n);
    w = Math.max(w, row.w + 2 * pad);
  }
  const total =
    rows.reduce((s, r) => s + r.h, 0) + gap * Math.max(0, rows.length - 1);
  const start = base
    ? Math.max(base.h, ...[...base.boxes.values()].map((b) => b.y + b.h + gap))
    : pad;
  const h = Math.max(parent.h, start + total + pad);
  let y = base ? start : (h - total) / 2;
  for (const row of rows) {
    let x = (w - row.w) / 2;
    for (const n of row.items) {
      boxes.set(n.id, { x, y: y + (row.h - n.h) / 2, w: n.w, h: n.h });
      x += n.w + gap;
    }
    y += row.h + gap;
  }
  return { w, h, boxes };
}

// Changes are always derived from original dimensions. Widening a compact
// card or removing a child must undo any temporary wrapping and growth.
export function reflow(doc: Board): Board {
  if (!doc.layers.some((n) => n.flow || n.basis || flexible(n))) return doc;
  const byParent = new Map<string | null, Layer[]>();
  const original = new Map(doc.layers.map((n) => [n.id, n]));
  for (const n of doc.layers) {
    if (n.hidden) continue;
    if (!byParent.has(n.parent)) byParent.set(n.parent, []);
    byParent.get(n.parent)!.push(n);
  }
  const changed = new Map<string, Layer>();
  function arrange(p: Layer, items: Layer[]): Arrangement {
    if(p.flow==='grid')return grid(p,items,measure)
    if(flexible(p)||items.some(flexible)||p.layout==='wrap'&&p.flow==='auto'&&cardRow(items))
      return tracks(p,items,vertical(p),measure)
    // Auto card groups can stack when the horizontal track runs out of room.
    // Keep ordinary toolbars and explicitly directed rows on their own track.
    if (stackCards(p,items))
      return rail({...p,flow:"column"},items.map(n=>n.flow?measure(n,n):n));
    if (!p.layout)
      return rail(
        p,
        items.map((n) => (n.flow ? measure(n, n) : n)),
      );
    if (p.flow !== "auto" || p.layout === "wrap")
      return wrap(p, items, measure);
    let base = compose(p, items);
    if (!base) return wrap(p, items, measure);
    if (p.layout === "features") {
      let minimumCardWidth = 0;
      const heights = items.map((n) => {
        const box = base!.boxes.get(n.id);
        if (!box || n.layout !== "feature") return n;
        const { w, h } = measure(n, box);
        if (w > box.w) minimumCardWidth = Math.max(minimumCardWidth, w);
        return h > box.h ? { ...n, h } : n;
      });
      if (minimumCardWidth || heights.some((n, i) => n !== items[i]))
        base = compose(p, heights, minimumCardWidth) ?? base;
    }
    const extras = items.filter((n) => !base!.boxes.has(n.id));
    return extras.length ? wrap(p, extras, measure, base) : base;
  }
  // A nested block is first measured to size its parent and then positioned.
  // Reuse the first result instead of walking its descendants twice.
  const measured = new Map<string, { w: number; h: number; node: Layer }>();
  function measure(n: Layer, box: Box): Layer {
    const cached = measured.get(n.id);
    if (cached && cached.w === dim(box.w) && cached.h === dim(box.h))
      return cached.node;
    measured.delete(n.id);
    const node = visit(n, box, true);
    measured.set(n.id, { w: dim(box.w), h: dim(box.h), node });
    return node;
  }
  function visit(n: Layer, box: Box, managed: boolean,parent?:Layer): Layer {
    const prev = original.get(n.id)!;
    const target = { w: dim(box.w), h: dim(box.h) };
    if(!managed&&flexible(n)){
      const size=intrinsic(n)
      if(n.widthMode==='fill')target.w=dim(parent?.widthMode==='hug'?size.w:(parent?.w??doc.width)-n.x)
      if(n.heightMode==='fill')target.h=dim(parent?.heightMode==='hug'?size.h:(parent?.h??doc.height)-n.y)
      if(!n.flow&&n.widthMode==='hug')target.w=dim(size.w)
      if(!n.flow&&n.heightMode==='hug')target.h=dim(size.h)
    }
    const basis = managed
      ? (prev.basis ?? { w: n.w, h: n.h, font: n.font })
      : undefined;
    const next: Layer = {
      ...prev,
      ...target,
      x: round(box.x),
      y: round(box.y),
      font: clamp(round(box.font ?? n.font), 6, 512),
    };
    delete next.flowSize;
    if (basis) next.basis = basis;
    else delete next.basis;
    const cached = measured.get(n.id);
    if (cached && cached.node.w === target.w && cached.node.h === target.h) {
      if (cached.node.flowSize) next.flowSize = cached.node.flowSize;
    } else {
      const members = byParent.get(n.id) ?? [];
      if (next.flow && members.length) {
        const items = members.map(natural);
        const result = arrange(next, items);
        next.w = dim(next.widthMode==="hug"?result.w:next.widthMode==="fixed"?target.w:Math.max(result.w,target.w));
        next.h = dim(next.heightMode==="hug"?result.h:next.heightMode==="fixed"?target.h:Math.max(result.h,target.h));
        if (next.w !== target.w || next.h !== target.h) next.flowSize = target;
        for (const child of items)
          visit(child, result.boxes.get(child.id) ?? child, true);
      } else {
        if(n.kind==="frame"){
          if(n.widthMode==="hug")next.w=dim(Math.max(32,...members.map(c=>c.x+c.w))+(n.padding??0))
          if(n.heightMode==="hug")next.h=dim(Math.max(32,...members.map(c=>c.y+c.h))+(n.padding??0))
        }
        for (const child of members)
          visit(
            child,
            child.flowSize ? { ...child, ...child.flowSize } : child,
            false,next,
          );
      }
    }
    if (
      next.w === prev.w &&
      next.h === prev.h &&
      next.x === prev.x &&
      next.y === prev.y &&
      next.font === prev.font &&
      next.basis === prev.basis &&
      next.flowSize?.w === prev.flowSize?.w &&
      next.flowSize?.h === prev.flowSize?.h
    ) {
      changed.delete(n.id);
      return prev;
    }
    changed.set(n.id, next);
    return next;
  }
  for (const n of byParent.get(null) ?? [])
    visit(n, n.flowSize ? { ...n, ...n.flowSize } : n, false);
  return changed.size
    ? { ...doc, layers: doc.layers.map((n) => changed.get(n.id) ?? n) }
    : doc;
}

// The drop marker and the actual insertion use exactly the same midpoint test.
function slot(doc: Board, parent: Layer, point?: XY, excludeId?: string) {
  const box = absolute(doc, parent);
  const custom =
    parent.flow === "auto" && parent.layout && parent.layout !== "wrap";
  const column = custom ? false : vertical(parent,doc);
  const axis = column ? "y" : "x",
    side = column ? "h" : "w";
  const all = children(doc, parent.id).filter(
    (n) => !n.hidden && n.id !== excludeId,
  );
  let items = custom ? all.filter((n) => !n.slot) : all;
  let center = box[column ? "w" : "h"] / 2;
  if (custom && !items.length) center = box.h - 6;
  if ((parent.layout||parent.flow==='grid') && !column && items.length && point) {
    const mid = (n: Layer) => parent.flow==='grid'?n.y:n.y + n.h / 2;
    const nearest = items.reduce((a, b) =>
      Math.abs(b.y+b.h/2 + box.y - point.y) < Math.abs(a.y+a.h/2 + box.y - point.y)
        ? b
        : a,
    );
    center = mid(nearest);
    const row = items.filter((n) => Math.abs(mid(n) - center) < 1);
    if(parent.flow==='grid')center+=Math.max(...row.map(n=>n.h))/2;
    const nextRow = items[items.indexOf(row.at(-1)!) + 1];
    if (nextRow && point.x >= box.x + row.at(-1)!.x + row.at(-1)!.w / 2)
      return {
        box,
        column,
        next: nextRow,
        offset: row.at(-1)!.x + row.at(-1)!.w + 4,
        center,
      };
    items = row;
  }
  const pos = point ? point[axis] - box[axis] : Infinity;
  const index = items.findIndex((n) => pos < n[axis] + n[side] / 2);
  const next = items[index],
    prev = items[(index < 0 ? items.length : index) - 1];
  const end = prev && prev[axis] + prev[side];
  const offset =
    next && prev
      ? (end + next[axis]) / 2
      : next
        ? next[axis] - 4
        : prev
          ? end + 4
          : box[side] / 2;
  return { box, column, next, offset, center };
}

export function insertionLine(
  doc: Board,
  parent: Layer,
  point: XY,
  excludeId?: string,
): Rect {
  const { box, column, offset, center } = slot(doc, parent, point, excludeId);
  const cross = column ? box.w : box.h;
  const length = Math.min(60, cross * 0.75);
  const middle = center - length / 2;
  return column
    ? { x: box.x + middle, y: box.y + offset - 1, w: length, h: 2 }
    : { x: box.x + offset - 1, y: box.y + middle, w: 2, h: length };
}

export function insertAt(
  doc: Board,
  parent: Layer,
  child: Layer,
  point?: XY,
  others: string[] = [],
): Board {
  if (!parent.flow) return reflow(doc);
  const siblings = children(doc, parent.id);
  const from = siblings.findIndex((n) => n.id === child.id);
  if (from < 0) return reflow(doc);
  const active = new Set([child.id, ...others]);
  const rest = siblings.filter((n) => !active.has(n.id));
  const moving = siblings.filter((n) => active.has(n.id));
  const under = others.length
    ? { ...doc, layers: doc.layers.filter((n) => !active.has(n.id)) }
    : doc;
  const { next } = slot(under, parent, point, child.id);
  const to = next ? rest.indexOf(next) : rest.length;
  rest.splice(to, 0, ...moving);
  if (rest.every((n, i) => n === siblings[i])) return reflow(doc);
  let index = 0;
  const layers = doc.layers.map((n) =>
    n.parent === parent.id ? rest[index++] : n,
  );
  return reflow({ ...doc, layers });
}
