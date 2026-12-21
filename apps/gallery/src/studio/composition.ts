import type { Layer, Rect } from "./schema";
import { clamp, round } from "./tree";

type Box = Rect & { font?: number };
type Composition = { w: number; h: number; boxes: Map<string, Box> };

// A slot describes a role within a preset, independent of its editable name.
// A second copy, or an item moved from another preset, joins the regular flow.
const roles = {
  hero: ["eyebrow", "headline", "subhead", "start", "demo", "visual"],
  features: ["card0", "card1", "card2"],
  feature: ["symbol", "featureTitle", "featureNote"],
  cta: ["question", "action"],
  profile: ["avatar", "userName", "role", "follow", "share"],
  confirm: ["prompt", "close", "detail", "cancel", "accept"],
  status: ["indicator", "state", "settings", "progress"],
};

// Avoid DOM measurement so the editor, thumbnails and exported designs agree.
// Allow extra line height for edited copy and explicit line breaks.
function units(line: string) {
  return Array.from(line).reduce(
    (sum, c) => sum + (c === " " ? 0.34 : c.charCodeAt(0) < 128 ? 0.68 : 1.04),
    0,
  );
}
function measure(n: Layer, width: number) {
  const lines = n.text.split("\n").map(units);
  const w = Math.min(Math.max(32, n.w), width);
  const floor = n.font >= 32 ? 23 : n.font >= 20 ? 18 : 14;
  const font = Math.min(
    n.font,
    Math.max(floor, Math.floor(w / Math.max(1, ...lines))),
  );
  const count = lines.reduce(
    (sum, length) => sum + Math.max(1, Math.ceil((length * font) / w)),
    0,
  );
  return {
    w,
    font,
    h: Math.max(
      Math.ceil((n.h * font) / n.font),
      Math.ceil(count * font * 1.32),
    ),
  };
}

export function compose(
  parent: Layer,
  items: Layer[],
  minimumCardWidth = 0,
): Composition | undefined {
  const layout = parent.layout;
  if (!layout || layout === "wrap" || parent.flow !== "auto") return;
  const slots = new Map<string, Layer>();
  for (const n of items) {
    if (
      !n.hidden &&
      n.slot &&
      roles[layout].includes(n.slot) &&
      !slots.has(n.slot)
    )
      slots.set(n.slot, n);
  }
  const boxes = new Map<string, Box>();
  const w = Math.max(
    layout === "feature" || layout === "features" ? 168 : 196,
    parent.w,
  );
  if (!slots.size) return { w, h: 0, boxes };
  const extras = items.some(
    (n) => !n.hidden && (!n.slot || slots.get(n.slot) !== n),
  );
  const h = extras ? 0 : parent.h;
  const portrait = parent.h > w;
  const get = (slot: string) => slots.get(slot);
  // Re-evaluate after a user drags a button wider or increases its type size.
  // Its intrinsic size is retained in the editor and restored when space allows.
  const control = (slot: string, width: number) => {
    const n = get(slot);
    if (!n) return;
    const w = Math.min(width, Math.max(32, n.w));
    const span = units(n.text) + (n.icon && n.icon !== "none" ? 1.6 : 0);
    const font = Math.min(
      n.font,
      Math.max(12, Math.floor((w - 12) / Math.max(1, span))),
    );
    const lines = Math.max(1, Math.ceil((span * font) / (w - 4)));
    return {
      ...n,
      w,
      font,
      h: Math.max(n.h, Math.ceil(font * lines * 1.32) + 6),
    };
  };
  const put = (
    n: Layer,
    x: number,
    y: number,
    width = n.w,
    height = n.h,
    font?: number,
  ) => {
    const box: Box = {
      x: round(x),
      y: round(y),
      w: round(width),
      h: round(height),
    };
    if (font !== undefined || n.kind === "button") box.font = font ?? n.font;
    boxes.set(n.id, box);
    return box.y + box.h;
  };
  const text = (n: Layer, x: number, y: number, width: number) => {
    const size = measure(n, width);
    return put(n, x, y, size.w, size.h, size.font);
  };
  const finish = (bottom: number): Composition => ({
    w,
    h: Math.max(h, round(bottom)),
    boxes,
  });
  const moveDown = (dy: number) => {
    for (const box of boxes.values()) box.y = round(box.y + dy);
  };

  // Keep original button heights and icons. When there is no longer enough
  // space for both actions, each gets a full line.
  function actions(
    first: string,
    second: string,
    x: number,
    y: number,
    width: number,
    gap: number,
    align: "left" | "fill" | "right",
  ) {
    const buttons = [control(first, width), control(second, width)].filter(
      (n): n is Layer => !!n,
    );
    if (!buttons.length) return y;
    gap = parent.gap ?? gap;
    const total =
      buttons.reduce((sum, n) => sum + n.w, 0) + gap * (buttons.length - 1);
    if (total > width || (portrait && align === "fill")) {
      let bottom = y;
      for (const [index, n] of buttons.entries())
        bottom = put(n, x, bottom + (index ? gap : 0), width);
      return bottom;
    }
    if (align === "right") x += width - total;
    const height = Math.max(...buttons.map((n) => n.h));
    for (const [i, n] of buttons.entries()) {
      const size = n.w + (!i && align === "fill" ? width - total : 0);
      put(n, x, y + (height - n.h) / 2, size);
      x += size + gap;
    }
    return y + height;
  }

  if (layout === "features") {
    const cards = items.filter((n) => n.slot && slots.get(n.slot) === n);
    const gap = parent.gap ?? clamp(Math.round(w / 52), 12, 24);
    const space = gap * (cards.length - 1);
    // Keep the measured row/column structure on the second pass. A wide
    // nested control can require a wider card but must not invalidate the
    // heights already measured for this row.
    const stack = portrait || w < cards.length * 200 + space;
    const cardW = Math.max(
      minimumCardWidth,
      stack ? w : (w - space) / cards.length,
    );
    const minH = stack
      ? (h - space) / cards.length
      : Math.max(h, ...cards.map((n) => n.h));
    let bottom = 0;
    cards.forEach((n, i) => {
      const y = stack && i ? bottom + gap : 0;
      bottom = put(
        n,
        stack ? 0 : i * (cardW + gap),
        y,
        cardW,
        Math.max(minH, n.h),
      );
    });
    return {
      ...finish(bottom),
      w: round(stack ? cardW : cardW * cards.length + space),
    };
  }

  if (layout === "feature") {
    const pad = clamp(Math.round(w * 0.065), 16, 26);
    const inner = w - 2 * pad;
    const symbol = control("symbol", inner),
      title = get("featureTitle"),
      note = get("featureNote");
    let y = 0;
    if (symbol) y = put(symbol, pad, y);
    if (title) y = text(title, pad, y ? y + 10 : y, inner);
    if (note) y = text(note, pad, y ? y + 6 : y, inner);
    moveDown(Math.max(pad, (h - y) / 2 + 1));
    return finish(y + 2 * pad - 2);
  }

  if (layout === "hero") {
    const eyebrow = get("eyebrow"),
      title = get("headline"),
      sub = get("subhead"),
      visual = get("visual");
    const side = !!visual && slots.size > 1 && w >= 680 && !portrait;
    const airy = side && !sub && h >= 440;
    const pad = clamp(
      Math.round(w * (sub ? 64 / 1248 : 54 / 844)),
      18,
      sub ? 64 : 54,
    );
    const diameter = visual
      ? Math.min(
          visual.w,
          visual.h,
          side ? Math.round(w * 0.31) : Math.min(216, Math.round(w * 0.55)),
        )
      : 0;
    const artX = w - diameter - pad - (sub ? 26 : 10);
    const inner = side ? artX - pad - 8 : w - 2 * pad;
    let y = 0;
    if (eyebrow) y = text(eyebrow, pad, y, inner);
    if (title)
      y = text(title, pad - 4, y ? y + (airy ? 41 : 18) : 0, inner + 8);
    if (sub) y = text(sub, pad, y ? y + 12 : 0, inner);
    if (get("start") || get("demo")) {
      const gap = airy ? 91 : side && !extras ? 34 : 20;
      y = actions(
        "start",
        "demo",
        pad,
        y ? y + gap : 0,
        inner,
        sub ? 18 : 14,
        "left",
      );
    }
    if (visual && !side)
      y = put(visual, (w - diameter) / 2, y ? y + 20 : 0, diameter, diameter);
    const inset = clamp(pad, 18, 36);
    const height = Math.max(h, Math.max(y, diameter) + inset * 2);
    moveDown(Math.max(inset, (height - y) / 2 + (airy ? -17 : side ? 3 : 0)));
    if (side) put(visual, artX, (height - diameter) / 2, diameter, diameter);
    return finish(height);
  }

  if (layout === "cta") {
    const pad = clamp(Math.round(w / 20), 16, 36);
    const inner = w - pad * 2;
    const title = get("question"),
      button = control("action", inner);
    const stack = portrait || w < 540 || inner - (button?.w ?? 0) < 200;
    const right = button && !stack ? button.w + 26 : 0;
    const size = title && measure(title, inner - right);
    const titleH = size?.h ?? 0,
      actionH = button?.h ?? 0;
    const gap = title && button ? (parent.gap ?? 16) : 0;
    const height = stack ? titleH + gap + actionH : Math.max(titleH, actionH);
    const y = Math.max(Math.min(24, pad), (h - height) / 2 - (stack ? 0 : 1));
    if (title && size)
      put(
        title,
        pad,
        y + (stack ? 0 : (height - titleH) / 2),
        size.w,
        titleH,
        size.font,
      );
    if (button) {
      const x = stack || !title ? pad : w - pad - 6 - button.w;
      put(
        button,
        x,
        y + (stack ? titleH + gap : (height - actionH) / 2 + 1),
        Math.min(inner, button.w),
      );
    }
    return finish(y + height + Math.min(24, pad));
  }

  if (layout === "profile") {
    const pad = clamp(Math.round(w * 0.07), 16, 26);
    const avatar = control("avatar", w - 2 * pad),
      name = get("userName"),
      role = get("role");
    const stack = portrait || w < 245 || w - 2 * pad - (avatar?.w ?? 0) < 110;
    const x = avatar && !stack ? pad + avatar.w + 18 : pad;
    const top = avatar ? put(avatar, pad, pad) : pad;
    let y = stack && avatar ? top + 12 : pad + 2;
    if (name) y = text(name, x, y, w - x - pad);
    if (role) y = text(role, x, name ? y + 3 : y, w - x - pad);
    y = Math.max(top, y);
    if (get("follow") || get("share")) {
      const gap = extras || stack ? 16 : 52;
      y = actions("follow", "share", pad, y + gap, w - 2 * pad, 12, "fill");
    }
    return finish(y + pad + 2);
  }

  if (layout === "confirm") {
    const pad = clamp(Math.round(w * 0.07), 16, 28);
    const title = get("prompt"),
      close = control("close", w - 2 * pad),
      detail = get("detail");
    const x = close ? w - pad + 2 - close.w : w - pad;
    const start = pad - 2;
    let y = close ? put(close, x, start) : start;
    if (title)
      y =
        x - pad < 108
          ? text(title, pad, y + 8, w - pad * 2)
          : Math.max(y, text(title, pad, start, x - pad - (close ? 10 : 0)));
    if (detail) y = text(detail, pad, y + 13, w - pad * 2);
    if (get("cancel") || get("accept")) {
      const gap = extras || portrait ? 18 : 45;
      y = actions(
        "cancel",
        "accept",
        pad,
        y + gap,
        w - pad * 2 - 2,
        12,
        "right",
      );
    }
    return finish(y + pad);
  }

  const orb = get("indicator"),
    title = get("state"),
    progress = get("progress");
  const pad = clamp(Math.round(w * 0.05), 16, 24);
  const diameter = orb ? Math.min(orb.w, orb.h, (w - 2 * pad) * 0.48) : 0;
  const left = orb ? pad + diameter + 16 : pad;
  const settings = control("settings", w - pad - left - 8);
  const right = settings ? w - pad - settings.w - 8 : w - pad;
  const stack = portrait || right - left < 96;
  let y = orb ? put(orb, pad, pad + 2, diameter, diameter) : pad;
  if (settings) y = Math.max(y, put(settings, right, pad + 12));
  if (title)
    y = Math.max(
      y,
      stack
        ? text(title, pad, y + 12, w - 2 * pad)
        : text(title, left, pad + 12, right - left - 8),
    );
  if (progress)
    y = put(progress, pad, y + (extras || stack ? 16 : 28), w - 2 * pad);
  return finish(y + pad + 6);
}
