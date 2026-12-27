import {logo} from './previews'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Star,
  Lightbulb,
  Sun,
  Moon,
  Search,
  BookOpen,
  Layers3,
  LayoutGrid,
  Rows3,
  SquareMousePointer,
  ChartNoAxesCombined,
  PenTool, Images, Globe2, Sparkles, Palette, Pause, Play,
  ChevronDown,
  X,
  Copy,
  Check,
  Columns2,
  Laptop,
  Smartphone,
  ExternalLink,
  Package,
  History,
  ArrowUpRight,
  Code2,
  Menu,
  Box,
  Settings,
} from "lucide-react";
import { SegmentedControl, StatusBadge, type Theme } from "@long/ui/react";
import "@long/ui/styles.css";
import catalog from "../../../catalog.json";
import {Demo,Params} from "./demo";
import {Design} from "./design";
import {SettingsDialog,readPrefs,resetPrefs,writePref,type AppPrefs} from "./studio/settings";
import {platforms, sized,
  defaults,
  themes,
  themeLabels,
  snippet,
  type Mode,
  type Entry,
} from "./samples";
import { InspirationArt } from "./art";
import "./styles.css";
import "./scenes.css";

const Studio=lazy(()=>import('./studio'))
const { components, version } = catalog;
type Idea = {
  id: string;
  title: string;
  source: string;
  note: string;
  tags: string[];
  date: string;
  component: string | null;
  image?: string;
};
const ideas = Object.values(
  import.meta.glob<Idea>("../../../inspirations/*.json", {
    eager: true,
    import: "default",
  }),
).sort((a, b) => b.date.localeCompare(a.date));
const pics = import.meta.glob<string>(
  "../../../inspirations/*.{png,jpg,jpeg,webp}",
  { eager: true, import: "default", query: "?url" },
);
const changes = import.meta.glob<string>("../../../docs/changes/*.md", {
  eager: true,
  import: "default",
  query: "?raw",
});
const categories=[...new Set(components.map(c=>c.category))]
const controls:Record<string,typeof Box>={
 "粒子与背景":Sparkles,"地图与位置":Globe2,"影像":Images,"交互":SquareMousePointer,"数据展示":ChartNoAxesCombined,
}
const pages=["全部组件","我的收藏","灵感库","设计规范"]
const sources=["全部来源",...new Set(components.flatMap(c=>c.source.split(" / ")))]
const match = (text: string, term: string) =>
  term
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((t) => text.toLowerCase().includes(t));
function persist<T>(key: string, fallback: T) {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  }, [v, key]);
  return [v, set] as const;
}
function Filter({
  label,
  value,
  items,
  set,
  icon,
}: {
  label: string;
  value: string;
  items: readonly string[];
  set: (s: string) => void;
  icon?: ReactNode;
}) {
  return (
    <label className="filter">
      {icon}
      <span>{value}</span>
      <ChevronDown size={14} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {items.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
}
function Modal({
  children,
  close,
  small = false,
}: {
  children: ReactNode;
  close: () => void;
  small?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
    };
  }, []);
  return (
    <dialog
      aria-labelledby="modal-title"
      ref={ref}
      className={small ? "narrow" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">{children}</div>
    </dialog>
  );
}
function CopyButton({
  code,
  label = "复制代码",
  ariaLabel,
  compact = false,
}: {
  code: string;
  label?: string;
  ariaLabel?: string;
  compact?: boolean;
}) {
  const [result, set] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className={compact ? "install-copy" : "normal"}
      aria-label={ariaLabel}
      title={ariaLabel ?? label}
      onClick={async () => {
        window.clearTimeout(timer.current);
        try {
          await navigator.clipboard.writeText(code);
          set("已复制");
        } catch {
          set("请手动复制");
        }
        timer.current = window.setTimeout(() => set(""), 1700);
      }}
    >
      {result === "已复制" ? <Check /> : <Copy />}
      {result || label}
    </button>
  );
}
function Guide({ close }: { close: () => void }) {
  return (
    <Modal close={close} small>
      <header className="dialog-head">
        <h2 id="modal-title">使用指南</h2>
        <button aria-label="关闭" onClick={close}>
          <X />
        </button>
      </header>
      <section className="guide">
        <h3><PenTool/>设计工作台</h3>
        <p>左侧简笔搭骨架，右侧填动效，底部写 AI 说明并导出指令或离线 HTML。</p>
        <h3>
          <Package />
          本地安装
        </h3>
        <pre>pnpm use-ui "D:\Dev\Projects\MyApp" {version}</pre>
        <p>0.2.0 发行包不含 SeatPicker。选座请在太初仓库根目录安装当前源码包。</p>
        <pre>pnpm use-ui-source "&lt;项目路径&gt;"</pre>
        <h3>
          <Code2 />
          复用代码
        </h3>
        <p>TypeScript 和 React 按片段导入样式。原生 JS 在安装命令末尾加 public，并在 HTML 中加载样式。</p>
        <pre>{'<link rel="stylesheet" href="./long-ui/styles.css">'}</pre>
        <h3>
          <History />
          版本记录
        </h3>
        {Object.entries(changes)
          .reverse()
          .map(([key, value]) => (
            <p key={key}>
              <b>{key.split("/").pop()!.replace(".md", "")}</b>　{value}
            </p>
          ))}
      </section>
    </Modal>
  );
}
function Detail({
  platform, paused,
  entry: e,
  close,
  initial,
  baseMode,
  fav,
}: {
  entry: Entry;
  platform: string;paused:boolean;
  close: () => void;
  initial: Theme;
  baseMode: Mode;
  fav: ReactNode;
}) {
  const [config, set] = useState({...defaults,paused}),
    [theme, setTheme] = useState(initial),
    [other, setOther] = useState<Theme>(
      initial === "lumina" ? "dashboard" : "lumina",
    );
  const [mode, setMode] = useState<Mode>(baseMode),
    [dual, compare] = useState(false),
    [mobile, toggleMobile] = useState(false);
  const [tab, setTab] = useState(platform);
  const code = snippet(e.name, config, theme, mode, tab);
  const installCmd =
    (e.name === "SeatPicker"
      ? 'pnpm use-ui-source "<项目路径>"'
      : 'pnpm use-ui "<项目路径>" ' + version) +
    (tab === "原生 JS" ? " public" : "");
  const preview = (t: Theme, select: (theme: Theme) => void) => (
    <div className="sample">
      {dual && (
        <Filter
          label={select === setTheme ? "主风格" : "对比风格"}
          items={themeLabels}
          value={themeLabels[themes.indexOf(t)]}
          set={(s) => select(themes[themeLabels.indexOf(s)])}
        />
      )}
      <div
        className={"stage " + e.name + (mobile ? " mobile" : "")}
        data-mode={mode}
        style={
          e.name === "FloatingDock" && config.orientation === "vertical"
            ? {
                height: Math.max(
                  310,
                  config.count * (config.iconSize + config.gap) + 62,
                ),
              }
            : e.name==="MapCard"||e.name==="PhotoMap"?{height:config.height+32}:{}
        }
      >
        <Demo
          name={e.name}
          mode={mode}
          theme={t}
          settings={config}
          change={(part) =>
            set((prev) => ({
              ...prev,
              ...part,
              selected: Math.min(
                part.selected ?? prev.selected,
                (part.count ?? prev.count) - 1,
              ),
            }))
          }
        />
      </div>
    </div>
  );
  return (
    <Modal close={close}>
      <header className="dialog-head">
        <h2 id="modal-title">{e.title}</h2>
        <span>{e.name}</span>
        {fav}
        <button aria-label="关闭" onClick={close}>
          <X />
        </button>
      </header>
      <div className="detail-body">
        <div className="detail-bar">
          <p>{e.description}</p>
          <div className="preview-actions">
            {!dual && (
              <Filter
                label="预览风格"
                items={themeLabels}
                value={themeLabels[themes.indexOf(theme)]}
                set={(s) => setTheme(themes[themeLabels.indexOf(s)])}
                icon={<Layers3 />}
              />
            )}
            <button
              className="normal"
              aria-pressed={dual}
              onClick={() => compare(!dual)}
            >
              <Columns2 />
              风格对比
            </button>
            <button
              className="icon"
              title="窄屏预览"
              aria-label="窄屏预览"
              aria-pressed={mobile}
              onClick={() => toggleMobile(!mobile)}
            >
              {mobile ? <Smartphone /> : <Laptop />}
            </button>
            <button
              className="icon"
              aria-label="切换预览明暗"
              onClick={() => setMode(mode === "dark" ? "light" : "dark")}
            >
              {mode === "light" ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
        <div className={"sandbox" + (dual ? " dual" : "")}>
          <div className="samples">
            {preview(theme, setTheme)}
            {dual && preview(other, setOther)}
          </div>
          <Params
            name={e.name}
            d={config}
            update={(v) => set((p) => ({ ...p, ...v, selected:Math.min(v.selected??p.selected,(v.count??p.count)-1) }))}
          />
        </div>
        <div className="code-head">
          <SegmentedControl
            label="示例类型"
            size="sm"
            variant="compact"
            mode={baseMode} options={[...platforms, "API"].map((label) => ({
              value: label,
              label,
            }))}
            value={tab}
            onChange={setTab}
          />
          {tab !== "API" && <CopyButton code={code} />}
        </div>
        {tab === "API" ? (
          <div className="api">
            {[
              ...e.api,
              "theme · default | lumina | dashboard | nebula",
              "mode · light | dark",
              "className · 附加样式类",
              ...(sized(e.name)?["size · sm | md | lg"]:[]),
            ].map((s) => (
              <div key={s}>{s}</div>
            ))}
          </div>
        ) : (
          <>
            <div className="install-row">
              <pre className="install-cmd">{installCmd}</pre>
              <CopyButton
                code={installCmd}
                label="复制命令"
                ariaLabel="复制安装命令"
                compact
              />
            </div>
            <pre className="code">{code}</pre>
          </>
        )}
        <p className="hint">
          {e.source} · {e.name === "SeatPicker" ? "源码版（0.2.0 发行包不含选座）" : "v" + version}
          {"origin" in e && <span className="origin">{e.origin}</span>}
        </p>
      </div>
    </Modal>
  );
}

function App() {
  const [mode, setMode] = persist<Mode>("long.mode", "light"),
    [saved, save] = persist<string[]>("long.saved", []),
    [pinned, pin] = persist<string[]>("long.studio.pinned", []);
  const [name, choose] = useState(location.hash.slice(1));
  const [page, go] = useState(0),
    [category, cat] = useState(""),
    [query, search] = useState(""),
    [grid, layout] = persist("long.grid", true);
  const [source, from] = useState(sources[0]),
    [theme, style] = persist<Theme>("long.theme", "default"),
    [platform, setPlatform] = persist("long.code","TypeScript"), [paused,pause]=persist("long.paused",false);
  const [menu, open] = useState(false),
    [guide, help] = useState(false),
    [showSettings, openSettings] = useState(false),
    [studioPrefs, setStudioPrefs] = useState<AppPrefs>(readPrefs);
  const bar = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const hash = () => choose(location.hash.slice(1));
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") open(false);
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key === "," &&
        location.hash.slice(1) !== "studio" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        setStudioPrefs(readPrefs());
        openSettings(true);
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        import.meta.env.MODE !== "desktop" &&
        location.hash.slice(1) !== "studio" &&
        bar.current &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        bar.current.focus();
        bar.current.select();
      }
    };
    addEventListener("hashchange", hash);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("hashchange", hash);
      removeEventListener("keydown", key);
    };
  }, []);
  if(import.meta.env.MODE==='desktop'||name==='studio')return <Suspense fallback={null}><Studio saved={[...saved,...pinned]} favorite={name=>{const update=components.some(c=>c.name===name)?save:pin;update(prev=>prev.includes(name)?prev.filter(n=>n!==name):[...prev,name])}}/></Suspense>
  const active = components.find((c) => c.name === name);
  const reset = () => {
    search("");
    cat("");
    from(sources[0]);

  };
  const route = (i: number, c = "") => {
    reset();
    go(i);
    cat(c);
    open(false);
    window.scrollTo(0,0);
  };
  const list = components.filter(
    (c) =>
      (page !== 1 || saved.includes(c.name)) &&
      (!category || category === c.category) &&
      (source === sources[0] || c.source.includes(source)) &&

      match(
        [
          c.title,
          c.name,
          c.category,
          c.source,
          c.description,
          ...c.tags,
          ...c.platforms,
        ].join(" "),
        query,
      ),
  );
  const inspiration = ideas.filter((c) =>
    match([c.title, c.note, c.source, ...c.tags].join(" "), query),
  );
  const total = page === 2 ? inspiration.length : list.length;
  const star = (c: Entry) => (
    <button
      className="star icon"
      aria-pressed={saved.includes(c.name)}
      title={saved.includes(c.name) ? "取消收藏" : "收藏"}
      aria-label={"收藏" + c.title}
      onClick={() =>
        save(
          saved.includes(c.name)
            ? saved.filter((n) => n !== c.name)
            : [...saved, c.name],
        )
      }
    >
      <Star fill={saved.includes(c.name) ? "currentColor" : "none"} />
    </button>
  );
  const nav = (Icon: typeof Box, i: number) => (
    <button
      key={i}
      className={page === i && !category ? "active" : ""}
      onClick={() => route(i)}
    >
      <Icon />
      {pages[i]}
      {i<3&&<small>{[components.length,saved.length,ideas.length][i]}</small>}
    </button>
  );
  return (
    <div id="shell" className="lui-system" data-ui={mode} data-mode={mode} data-paused={paused||!!active||guide}>
      {menu && (
        <button
          className="scrim"
          aria-label="关闭侧栏"
          onClick={() => open(false)}
        />
      )}
      <aside className={menu ? "opened" : ""}>
        <button className="brand" onClick={() => route(0)}>
          <img src={logo} alt="" />
          太初 Archē<small>v{version}</small>
        </button>
        <nav aria-label="主菜单">
          <button className="studio-entry" onClick={()=>{open(false);location.hash="studio"}}><PenTool/>设计工作台<ArrowUpRight/></button>
          {[LayoutGrid, Star, Lightbulb, Palette].map(nav)}
          <hr />
          {categories.map((c) => {
            const Icon = controls[c]??Box;
            return (
              <button
                key={c}
                className={c === category ? "active" : ""}
                onClick={() => route(0, c)}
              >
                <Icon />
                {c}
                <small>
                  {components.filter((e) => e.category === c).length}
                </small>
              </button>
            );
          })}
        </nav>
        <div className="foot">
          <button onClick={() => { open(false); setStudioPrefs(readPrefs()); openSettings(true); }}>
            <Settings />
            设置
          </button>
          <button onClick={() => help(true)}>
            <BookOpen />
            使用指南
            <ArrowUpRight />
          </button>
        </div>
      </aside>
      <main>
        <header className="toolbar">
          <button
            aria-label="展开菜单"
            className="hamb icon"
            onClick={() => open(true)}
          >
            <Menu />
          </button>
          <h1>
            {category || pages[page]}
            {page!==3&&<small>{total}</small>}
          </h1>
          {page === 3 && (
            <Filter
              icon={<Layers3 />}
              label="主题风格"
              items={themeLabels}
              value={themeLabels[themes.indexOf(theme)]}
              set={(s) => style(themes[themeLabels.indexOf(s)])}
            />
          )}
          <div className="search">
            <Search />
            <input
              ref={bar}
              aria-label="搜索"
              value={query}
              placeholder={page === 2 ? "搜索灵感…" : "搜索组件…"}
              onChange={(e)=>{if(page===3)route(0);search(e.target.value)}}
            />
            {query ? (
              <button aria-label="清空搜索" onClick={() => search("")}>
                <X />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </div>
          <button type="button" className="icon motion" aria-label={paused?'播放动效':'暂停动效'} title={paused?'播放动效':'暂停动效'} aria-pressed={paused} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
          <button
            aria-label="切换明暗主题"
            title="切换明暗主题"
            className="icon mode"
            onClick={() => setMode(mode === "dark" ? "light" : "dark")}
          >
            {mode === "dark" ? <Sun /> : <Moon />}
          </button>
        </header>
        <section className="body">
          {page !== 3 && (
            <div className="heading">
              <div className="tools">
                {page !== 2 && (
                  <>
                    <Filter
                      icon={<Layers3 />}
                      label="主题风格"
                      items={themeLabels}
                      value={themeLabels[themes.indexOf(theme)]}
                      set={(s) => style(themes[themeLabels.indexOf(s)])}
                    />
                    <Filter
                      label="组件来源"
                      items={sources}
                      value={source}
                      set={from}
                    />
                    <Filter
                      label="技术栈"
                      items={platforms}
                      value={platform}
                      set={setPlatform}
                    />
                  </>
                )}
                <div className="layouts">
                  <button
                    aria-label="网格视图"
                    aria-pressed={grid}
                    onClick={() => layout(true)}
                  >
                    <LayoutGrid />
                  </button>
                  <button
                    aria-label="列表视图"
                    aria-pressed={!grid}
                    onClick={() => layout(false)}
                  >
                    <Rows3 />
                  </button>
                </div>
              </div>
            </div>
          )}
          {page===3?<Design theme={theme} mode={mode} paused={paused||!!active||guide}/>:!total ? (
            <div className="blank">
              <Search size={32} />
              <h3>
                {page === 1 && !saved.length
                  ? "还没有收藏的组件"
                  : "没有匹配的结果"}
              </h3>
              <button
                className="normal"
                onClick={() => route(page === 1 && !saved.length ? 0 : page)}
              >
                查看全部
              </button>
            </div>
          ) : (
            <div className={grid ? "grid" : "grid rows"}>
              {page === 2
                ? inspiration.map((c) => (
                    <article key={c.id} className="idea">
                      <div className={"stage "+(c.component??"")}>
                        {c.image ? (
                          <img
                            src={pics["../../../inspirations/" + c.image]}
                            alt={c.title}
                          />
                        ) : c.component ? (
                          <Demo name={c.component} theme={theme} mode={mode} paused={paused||!!active||guide} small={!grid}/>
                        ) : (
                          <InspirationArt id={c.id} />
                        )}
                      </div>
                      <section>
                        <div>
                          <h3>{c.title}</h3>
                          {c.component ? (
                            <a href={"#" + c.component}>
                              查看组件
                              <ArrowUpRight />
                            </a>
                          ) : (
                            <StatusBadge
                              mode={mode}
                              state="neutral"
                              label="待实现"
                              size="sm"
                            />
                          )}
                        </div>
                        <p>{c.note}</p>
                        <small title={c.source}>
                          {c.tags.join(" · ")}
                          {" · "}
                          {/^https?:\/\//.test(c.source) ? (
                            <a href={c.source} target="_blank" rel="noreferrer">
                              来源
                              <ExternalLink />
                            </a>
                          ) : (
                            c.source.split("/")[0]
                          )}
                        </small>
                      </section>
                    </article>
                  ))
                : list.map((c) => (
                    <article key={c.name} className="tile">
                      <div className={"stage " + c.name}>
                        <Demo
                          name={c.name}
                          theme={theme}
                          mode={mode}
                          paused={paused||!!active||guide} small={!grid}
                        />
                        <a
                          className="expand"
                          aria-label={"打开" + c.title}
                          href={"#" + c.name}
                        >
                          <ArrowUpRight />
                        </a>
                      </div>
                      <div className="label">
                        <a href={"#" + c.name}>
                          <b>{c.title}</b>
                          <span>{c.name}</span>
                        </a>
                        {!grid && <span className="source">{c.source}</span>}
                        {star(c)}
                      </div>
                    </article>
                  ))}
            </div>
          )}
        </section>
      </main>
      {active && (
        <Detail
          platform={platform} paused={paused}
          key={name}
          entry={active}
          fav={star(active)}
          initial={theme}
          baseMode={mode}
          close={() => {
            history.replaceState(null, "", location.pathname + location.search);
            choose("");
          }}
        />
      )}
      {guide && <Guide close={() => help(false)} />}
      {showSettings && (
        <SettingsDialog
          prefs={{ ...studioPrefs, mode, theme, platform, paused }}
          onChange={(k, v) => {
            writePref(k, v);
            setStudioPrefs((p) => ({ ...p, [k]: v }));
            if (k === "mode") setMode(v as Mode);
            else if (k === "theme") style(v as Theme);
            else if (k === "platform") setPlatform(v as string);
            else if (k === "paused") pause(v as boolean);
          }}
          onReset={() => {
            const next = resetPrefs();
            setStudioPrefs(next);
            setMode(next.mode);
            style(next.theme);
            setPlatform(next.platform);
            pause(next.paused);
          }}
          onClose={() => openSettings(false)}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
