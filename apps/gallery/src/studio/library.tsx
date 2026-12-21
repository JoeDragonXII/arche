import {
  memo,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type CSSProperties,
} from "react";
import {
  Frame,
  Type,
  MousePointer2,
  Blocks,
  Layers,
  Star,
  Search,
  LockKeyhole,
  LockKeyholeOpen,
  Eye,
  EyeOff,
  ChevronRight,
  X,
  Globe,
  ChartNoAxesCombined,
  CircleDot,
  Images,
  SquareMousePointer,
  Sparkles,
  TextCursorInput,
  Image as ImageIcon,
  List,
} from "lucide-react";
import catalog from "../../../../catalog.json";
import type { Editor } from "./editor";
import {
  basic,
  items,
  isEffect,
  layer,
  blank,
  effectDefaults,
  titleOf,
} from "./catalog";
import { children, lineage, isLocked } from "./tree";
import { dragType } from "./canvas";
import { type EffectName, type Layer, type Kind } from "./schema";
import { Scene } from "./scene";
import { Wireframe } from "./wireframes";
import { presets, isPreset, assetName, type Asset } from "./presets";

const icons: Record<string, typeof Frame> = {
  frame: Frame,
  text: Type,
  button: MousePointer2,
  input: TextCursorInput,
  media: ImageIcon,
  list: List,
  MapCard: Globe,
  PhotoMap: Globe,
  PhotoStack: Images,
  PhotoCompare: Images,
  MetricCard: ChartNoAxesCombined,
  ActivityHeatmap: ChartNoAxesCombined,
  StatusOrb: CircleDot,
};
export const iconOf = (kind: Kind) => icons[kind] ?? SquareMousePointer;
const byName = new Map(catalog.components.map((c) => [c.name, c]));

const effectGroups: { name: string; items: Asset[] }[] = [
  { name: "粒子类", items: ["ParticleGlow", "QuantumProgress", "StatusOrb"] },
  { name: "光效类", items: ["AuroraBackground", "BeamCard"] },
  { name: "地图与影像", items: ["MapCard", "PhotoMap", "PhotoStack", "PhotoCompare"] },
  { name: "数据图表", items: ["MetricCard", "ActivityHeatmap"] },
];
const dynamicSet = new Set<Asset>(effectGroups.flatMap((g) => g.items));

const displayNames: Partial<Record<Asset, string>> = {
  toolbar: "工具栏",
  benefits: "多栏卡片",
  confirm: "弹窗",
  like: "图标按钮",
};
const baseAssets: Asset[] = ["frame", "text", "button", "like", "input", "media"];
const leftGroups: { name: string; items: Asset[] }[] = [
  { name: "布局", items: ["navbar", "toolbar", "benefits", "list", "confirm"] },
  {
    name: "交互控件",
    items: items.filter((n) => !isEffect(n) && !dynamicSet.has(n)),
  },
  { name: "页面模板", items: ["studio", "landing", "dashboard", "twin"] },
];

// Precompute search text once at module load instead of rebuilding every render.
const searchIndex = new Map<Asset, string>();
for (const name of [
  ...basic,
  ...baseAssets,
  ...leftGroups.flatMap((g) => g.items),
  ...effectGroups.flatMap((g) => g.items),
]) {
  if (searchIndex.has(name)) continue;
  const c = byName.get(name);
  searchIndex.set(
    name,
    [
      name,
      displayNames[name] ?? "",
      assetName(name),
      isPreset(name) ? presets[name].tags + " " + presets[name].section : "",
      c?.category,
      ...(c?.tags ?? []),
      c?.source,
      c?.description,
    ]
      .join(" ")
      .toLowerCase(),
  );
}

const VisualThumbnail = memo(function VisualThumbnail({
  item,
  active,
}: {
  item: Asset;
  active: boolean;
}) {
  const doc = useMemo(() => {
    const d = blank();
    if (isEffect(item)) {
      d.width = 320;
      d.height = 202;
      const color = item === "ParticleGlow" ? "#292031" : "#211b46";
      const n = layer("frame", {
        radius: 18,
        border: 0,
        x: 82,
        y: 44,
        w: 156,
        h: 114,
        fill: color,
        effects: { [item]: effectDefaults[item] },
      });
      if (item === "AuroraBackground")
        Object.assign(n, { x: 0, y: 0, w: d.width, h: d.height, radius: 0 });
      if (item === "BeamCard") {
        n.effects.BeamCard = { enabled: true, color: "#947aff", radius: 145 };
        d.layers.push(
          layer("text", {
            parent: n.id,
            name: "流光",
            w: n.w,
            h: n.h,
            text: "✧",
            font: 42,
            weight: 600,
            ink: "#eee8ff",
            align: "center",
          }),
        );
      }
      if (item === "ParticleGlow") {
        n.clip = true;
        n.effects.ParticleGlow = {
          ...effectDefaults.ParticleGlow,
          reach: 28,
          density: 96,
        };
        d.layers.push(
          layer("text", {
            parent: n.id,
            w: n.w,
            h: n.h,
            text: "✦",
            font: 42,
            weight: 600,
            ink: "#ffe6c8",
            align: "center",
          }),
        );
      }
      d.background = "#121323";
      d.layers.push(n);
      return d;
    }
    const n = layer(item as Kind);
    if (
      [
        "PhotoStack",
        "ActivityHeatmap",
        "MetricCard",
        "PhotoCompare",
        "MapCard",
        "PhotoMap",
      ].includes(item)
    ) {
      d.width = n.w + 26;
      d.height = n.h + 26;
      if (item === "PhotoCompare") {
        d.width = n.w;
        d.height = n.h;
        n.radius = 0;
      }
    } else {
      d.width = Math.max(n.w + 32, 300);
      d.height = Math.max(n.h + 24, 188);
    }
    if (item === "StatusOrb" || item === "QuantumProgress") {
      d.background = "#14132a";
      if (item === "StatusOrb") n.w = n.h = 114;
    } else {
      d.background = "#eeeff7";
    }
    if (item === "MapCard" || item === "PhotoMap") {
      n.props.controls = false;
      n.mode = item === "MapCard" ? "dark" : "light";
      if (item === "MapCard") d.background = "#121426";
    }
    n.x = (d.width - n.w) / 2;
    n.y = (d.height - n.h) / 2;
    d.layers = [n];
    return d;
  }, [item]);
  return (
    <div
      className="st-thumb st-visual-thumb"
      inert
      aria-hidden="true"
      style={{ background: doc.background }}
    >
      <div
        style={{
          width: doc.width,
          height: doc.height,
          transform:
            "translate(-50%,-50%) scale(min(calc(100cqw / " +
            doc.width +
            "px),calc(100cqh / " +
            doc.height +
            "px)))",
        }}
      >
        <Scene doc={doc} paused={!active} editing />
      </div>
    </div>
  );
});

export type Triggers = {
  ed: Editor;
  carry: (item: Asset | null) => void;
  saved: string[];
  favorite: (name: string) => void;
};

function startDrag(e: DragEvent, item: Asset, carry: Triggers["carry"]) {
  e.dataTransfer.effectAllowed = "copy";
  e.dataTransfer.setData(dragType, item);
  const thumb = e.currentTarget.parentElement?.querySelector(
    ".st-thumb,.st-basic-wire",
  );
  if (thumb)
    e.dataTransfer.setDragImage(
      thumb,
      thumb.clientWidth / 2,
      thumb.clientHeight / 2,
    );
  carry(item);
}

const WireTile = memo(function WireTile({
  item,
  starred,
  onAdd,
  onFavorite,
  carry,
}: {
  item: Asset;
  starred: boolean;
  onAdd: (item: Asset) => void;
  onFavorite: (name: string) => void;
  carry: Triggers["carry"];
}) {
  const label = displayNames[item] ?? assetName(item);
  return (
    <div className="st-material">
      <div className="st-thumb st-wire-thumb" aria-hidden="true">
        <Wireframe item={item} />
      </div>
      <button
        className="st-item"
        draggable
        data-item={item}
        title={
          isPreset(item)
            ? label +
              (presets[item].page
                ? " · 点击新建，拖入当前画板"
                : " · 点击或拖入画板")
            : label + " · " + item
        }
        aria-label={"添加" + label}
        onDragStart={(e) => startDrag(e, item, carry)}
        onDragEnd={() => carry(null)}
        onClick={() => onAdd(item)}
      >
        <span>{label}</span>
      </button>
      <button
        className="st-fav"
        title={starred ? "取消收藏" : "收藏"}
        aria-label={"收藏" + label}
        aria-pressed={starred}
        onClick={() => onFavorite(item)}
      >
        <Star fill={starred ? "currentColor" : "none"} />
      </button>
    </div>
  );
});

const EffectTile = memo(function EffectTile({
  item,
  starred,
  applied,
  paused,
  onAdd,
  onFavorite,
  carry,
}: {
  item: Asset;
  starred: boolean;
  applied: boolean;
  paused: boolean;
  onAdd: (item: Asset) => void;
  onFavorite: (name: string) => void;
  carry: Triggers["carry"];
}) {
  const [hot, setHot] = useState(false);
  const label = displayNames[item] ?? assetName(item);
  const overlay = isEffect(item);
  return (
    <div
      className="st-material st-fx-card"
      data-applied={applied}
      data-overlay={overlay || undefined}
    >
      <VisualThumbnail item={item} active={hot && !paused} />
      {overlay && (
        <span className="st-overlay-tag" aria-hidden="true">
          ✦ 叠加
        </span>
      )}
      <button
        className="st-item"
        draggable
        data-item={item}
        title={
          overlay
            ? label + " · 拖到任意容器上叠加动效"
            : label + " · 点击或拖入容器填充"
        }
        aria-label={"添加" + label}
        onMouseEnter={() => setHot(true)}
        onMouseLeave={() => setHot(false)}
        onDragStart={(e) => startDrag(e, item, carry)}
        onDragEnd={() => carry(null)}
        onClick={() => onAdd(item)}
      >
        <span>{label}</span>
      </button>
      <button
        className="st-fav"
        title={starred ? "取消收藏" : "收藏"}
        aria-label={"收藏" + label}
        aria-pressed={starred}
        onClick={() => onFavorite(item)}
      >
        <Star fill={starred ? "currentColor" : "none"} />
      </button>
    </div>
  );
});

const EffectsCatalogInner = memo(function EffectsCatalogInner({
  saved,
  appliedKey,
  paused,
  onAdd,
  onFavorite,
  carry,
}: {
  saved: string[];
  appliedKey: string;
  paused: boolean;
  onAdd: (item: Asset) => void;
  onFavorite: (name: string) => void;
  carry: Triggers["carry"];
}) {
  const applied = useMemo(
    () => new Set(appliedKey ? appliedKey.split(",") : []),
    [appliedKey],
  );
  return (
    <div className="st-effects-catalog">
      {effectGroups.map((group) => (
        <section
          key={group.name}
          className={
            group.name === "粒子类" || group.name === "光效类"
              ? "st-fx-section st-motion-shelf"
              : "st-fx-section"
          }
        >
          <h3>{group.name}</h3>
          <div className="st-material-grid">
            {group.items.map((item) => (
              <EffectTile
                key={item}
                item={item}
                starred={saved.includes(item)}
                applied={isEffect(item) && applied.has(item)}
                paused={paused}
                onAdd={onAdd}
                onFavorite={onFavorite}
                carry={carry}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
});

export function EffectsCatalog(props: Triggers) {
  const edRef = useRef(props.ed);
  edRef.current = props.ed;
  const favRef = useRef(props.favorite);
  favRef.current = props.favorite;
  const stableAdd = useMemo(
    () => (item: Asset) => {
      edRef.current.add(item);
      edRef.current.openSide(null);
    },
    [],
  );
  const stableFav = useMemo(
    () => (name: string) => favRef.current(name),
    [],
  );
  const appliedKey = (
    ["ParticleGlow", "AuroraBackground", "BeamCard"] as EffectName[]
  )
    .filter((k) => props.ed.selected?.effects[k]?.enabled)
    .join(",");
  return (
    <EffectsCatalogInner
      saved={props.saved}
      appliedKey={appliedKey}
      paused={props.ed.paused || !!props.ed.dialog}
      onAdd={stableAdd}
      onFavorite={stableFav}
      carry={props.carry}
    />
  );
}

const AssetListInner = memo(function AssetListInner({
  saved,
  onAdd,
  onFavorite,
  carry,
}: {
  saved: string[];
  onAdd: (item: Asset) => void;
  onFavorite: (name: string) => void;
  carry: Triggers["carry"];
}) {
  const [q, query] = useState("");
  const [starred, limit] = useState(false);
  const { base, visible } = useMemo(() => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const match = (name: Asset) => {
      if (starred && !saved.includes(name)) return false;
      if (!terms.length) return true;
      const hay = searchIndex.get(name) ?? "";
      return terms.every((t) => hay.includes(t));
    };
    return {
      base: baseAssets.filter(match),
      visible: leftGroups
        .map((g) => ({ ...g, items: g.items.filter(match) }))
        .filter((g) => g.items.length),
    };
  }, [q, starred, saved]);
  return (
    <>
      <div className="st-asset-search">
        <label>
          <Search />
          <input
            aria-label="搜索素材"
            placeholder="搜索组件"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          {q && (
            <button aria-label="清空搜索" onClick={() => query("")}>
              <X />
            </button>
          )}
        </label>
        <button
          title="只看收藏"
          aria-label="只看收藏"
          aria-pressed={starred}
          onClick={() => limit(!starred)}
        >
          <Star fill={starred ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="st-scroll st-materials">
        {base.length > 0 && (
          <section className="st-basic">
            <h3>基础</h3>
            <div>
              {base.map((item) => {
                const label = displayNames[item] ?? assetName(item);
                return (
                  <button
                    className="st-basic-item"
                    key={item}
                    draggable
                    data-item={item}
                    title={"拖入" + label}
                    onDragStart={(e) => startDrag(e, item, carry)}
                    onDragEnd={() => carry(null)}
                    onClick={() => onAdd(item)}
                  >
                    <span className="st-basic-wire">
                      <Wireframe item={item} />
                    </span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {visible.map((g) => (
          <section key={g.name}>
            <h3>{g.name}</h3>
            <div className="st-material-grid" data-section={g.name}>
              {g.items.map((item) => (
                <WireTile
                  key={item}
                  item={item}
                  starred={saved.includes(item)}
                  onAdd={onAdd}
                  onFavorite={onFavorite}
                  carry={carry}
                />
              ))}
            </div>
          </section>
        ))}
        {!base.length && !visible.length && (
          <div className="st-empty">
            {starred ? "暂无收藏" : "无匹配组件"}
            <button
              onClick={() => {
                limit(false);
                query("");
              }}
            >
              查看全部
            </button>
          </div>
        )}
      </div>
    </>
  );
});

function AssetList(props: Triggers) {
  const edRef = useRef(props.ed);
  edRef.current = props.ed;
  const favRef = useRef(props.favorite);
  favRef.current = props.favorite;
  const stableAdd = useMemo(
    () => (item: Asset) => {
      edRef.current.add(item);
      edRef.current.openSide(null);
    },
    [],
  );
  const stableFav = useMemo(
    () => (name: string) => favRef.current(name),
    [],
  );
  return (
    <AssetListInner
      saved={props.saved}
      onAdd={stableAdd}
      onFavorite={stableFav}
      carry={props.carry}
    />
  );
}

function Tree({ ed }: { ed: Editor }) {
  const [closed, collapse] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const layerMime = "application/x-long-ui-layer";
  function move(e: DragEvent, parent?: string) {
    e.stopPropagation();
    e.preventDefault();
    setTarget("");
    const id = e.dataTransfer.getData(layerMime);
    if (id) {
      ed.nest(id, parent);
      collapse((c) => c.filter((key) => key !== parent));
    }
  }
  function over(e: DragEvent, id: string) {
    if (!e.dataTransfer.types.includes(layerMime)) return;
    e.stopPropagation();
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setTarget(id);
  }
  function render(n: Layer, depth: number): React.ReactNode {
    const icon = iconOf(n.kind);
    const Icon = icon;
    const subs = children(ed.doc, n.id);
    const folded = closed.includes(n.id);
    const disabled = lineage(ed.doc, n)
      .slice(0, -1)
      .some((p) => p.locked || p.hidden);
    return (
      <div key={n.id} className="st-tree-branch">
        <div
          className="st-tree-row"
          data-target={target === n.id}
          data-hidden={disabled || n.hidden}
          data-chosen={ed.ids.includes(n.id)}
          style={{ "--depth": depth } as CSSProperties}
          draggable={!isLocked(ed.doc, n)}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData(layerMime, n.id);
          }}
          onDragEnd={() => setTarget("")}
          onDragOver={(e) => {
            if (n.kind === "frame") over(e, n.id);
          }}
          onDrop={(e) => {
            if (n.kind === "frame") move(e, n.id);
          }}
        >
          {subs.length ? (
            <button
              title={folded ? "展开" : "折叠"}
              onClick={() =>
                collapse(
                  folded
                    ? closed.filter((id) => id !== n.id)
                    : [...closed, n.id],
                )
              }
            >
              <ChevronRight
                style={{ transform: folded ? "none" : "rotate(90deg)" }}
              />
            </button>
          ) : (
            <i />
          )}
          <button
            className="st-tree-name"
            title={n.name}
            data-node={n.id}
            onClick={(e) => {
              if (e.shiftKey || e.ctrlKey || e.metaKey || ed.tool === "multi")
                ed.toggleSelection(n);
              else ed.select([n.id]);
              if (innerWidth <= 830) ed.openSide(null);
            }}
          >
            <Icon />
            <span>{n.name || titleOf(n.kind)}</span>
            {Object.values(n.effects).some((f) => f?.enabled) && (
              <Sparkles className="st-spark" />
            )}
          </button>
          <button
            disabled={disabled}
            className="st-tree-act"
            title={n.locked ? "解锁" : "锁定"}
            aria-label={(n.locked ? "解锁" : "锁定") + n.name}
            onClick={() => ed.update(n.id, { locked: !n.locked })}
          >
            {n.locked ? <LockKeyhole /> : <LockKeyholeOpen />}
          </button>
          <button
            disabled={disabled}
            className="st-tree-act"
            title={n.hidden ? "显示" : "隐藏"}
            aria-label={(n.hidden ? "显示" : "隐藏") + n.name}
            onClick={() => ed.update(n.id, { hidden: !n.hidden })}
          >
            {n.hidden ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {!folded && subs.reverse().map((l) => render(l, depth + 1))}
      </div>
    );
  }
  return (
    <div
      className="st-scroll st-layers"
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setTarget("");
      }}
    >
      <button
        className="st-root-layer"
        data-target={target === "root"}
        onClick={() => ed.select([])}
        onDragOver={(e) => over(e, "root")}
        onDrop={(e) => move(e)}
      >
        <Frame />
        {ed.doc.title || "画板"}
      </button>
      {children(ed.doc, null)
        .reverse()
        .map((l) => render(l, 0))}
    </div>
  );
}
export function Library(props: Triggers) {
  const { ed } = props;
  return (
    <div className="st-rail st-library" data-open={ed.side === "left"}>
      <div className="st-tabs">
        <button
          aria-pressed={ed.panel === "assets"}
          onClick={() => ed.setPanel("assets")}
        >
          <Blocks />
          组件
        </button>
        <button
          aria-pressed={ed.panel === "layers"}
          onClick={() => ed.setPanel("layers")}
        >
          <Layers />
          图层
        </button>
        <button
          className="st-mobile"
          onClick={() => ed.openSide(null)}
          aria-label="收起素材栏"
        >
          <X />
        </button>
      </div>
      {ed.panel === "assets" ? <AssetList {...props} /> : <Tree ed={ed} />}
    </div>
  );
}
