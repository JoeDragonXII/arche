import { useEffect, useRef, useState } from "react";
import { RotateCcw, Settings, X } from "lucide-react";
import { listDrafts } from "./storage";
import type { Theme } from "@long/ui/react";

export type AppPrefs = {
  mode: "light" | "dark";
  theme: Theme;
  platform: string;
  paused: boolean;
  sketch: boolean;
  grid: boolean;
  snap: boolean;
  scaleChildren: boolean;
  boardPreset: "desktop" | "tablet" | "mobile";
};

export const boardPresets = {
  desktop: { label: "桌面 1440×900", width: 1440, height: 900 },
  tablet: { label: "平板 1024×768", width: 1024, height: 768 },
  mobile: { label: "手机 390×844", width: 390, height: 844 },
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function readPrefs(): AppPrefs {
  let sketch = true;
  let grid = true;
  let snap = true;
  let scaleChildren = false;
  let boardPreset: AppPrefs["boardPreset"] = "desktop";
  try {
    sketch = localStorage.getItem("long.studio.sketch") !== "false";
    grid = localStorage.getItem("long.studio.grid") !== "false";
    snap = localStorage.getItem("long.studio.snap") !== "false";
    scaleChildren = localStorage.getItem("long.studio.scale") === "true";
    const preset = localStorage.getItem("long.studio.board");
    if (preset === "desktop" || preset === "tablet" || preset === "mobile")
      boardPreset = preset;
  } catch {}
  return {
    mode: readJson<"light" | "dark">("long.mode", "light"),
    theme: readJson<Theme>("long.theme", "default"),
    platform: readJson<string>("long.code", "TypeScript"),
    paused: readJson<boolean>("long.paused", false),
    sketch,
    grid,
    snap,
    scaleChildren,
    boardPreset,
  };
}

export function writePref<K extends keyof AppPrefs>(key: K, value: AppPrefs[K]) {
  try {
    switch (key) {
      case "mode":
        localStorage.setItem("long.mode", JSON.stringify(value));
        break;
      case "theme":
        localStorage.setItem("long.theme", JSON.stringify(value));
        break;
      case "platform":
        localStorage.setItem("long.code", JSON.stringify(value));
        break;
      case "paused":
        localStorage.setItem("long.paused", JSON.stringify(value));
        break;
      case "sketch":
        localStorage.setItem("long.studio.sketch", String(value));
        break;
      case "grid":
        localStorage.setItem("long.studio.grid", String(value));
        break;
      case "snap":
        localStorage.setItem("long.studio.snap", String(value));
        break;
      case "scaleChildren":
        localStorage.setItem("long.studio.scale", String(value));
        break;
      case "boardPreset":
        localStorage.setItem("long.studio.board", String(value));
        break;
    }
  } catch {}
}

export function resetPrefs(): AppPrefs {
  const keys = [
    "long.mode",
    "long.theme",
    "long.code",
    "long.paused",
    "long.studio.sketch",
    "long.studio.grid",
    "long.studio.snap",
    "long.studio.scale",
    "long.studio.board",
  ];
  try {
    for (const k of keys) localStorage.removeItem(k);
  } catch {}
  return readPrefs();
}

export function SettingsDialog({
  prefs,
  onChange,
  onReset,
  onClose,
}: {
  prefs: AppPrefs;
  onChange: <K extends keyof AppPrefs>(key: K, value: AppPrefs[K]) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draftCount, setDraftCount] = useState<number | null>(null);
  const [savedCount] = useState(() => {
    const a = readJson<string[]>("long.saved", []);
    const b = readJson<string[]>("long.studio.pinned", []);
    return new Set([...a, ...b]).size;
  });

  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    let cancelled = false;
    void listDrafts().then(
      (rows) => {
        if (!cancelled) setDraftCount(rows.length);
      },
      () => {},
    );
    return () => {
      cancelled = true;
      if (el.open) el.close();
    };
  }, []);

  return (
    <dialog
      className="st-dialog st-settings-dialog"
      ref={ref}
      aria-labelledby="st-settings-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="st-modal st-settings-modal">
        <div className="st-dialog-head">
          <h2 id="st-settings-title">
            <Settings size={18} />
            设置
          </h2>
          <button aria-label="关闭" onClick={onClose}>
            <X />
          </button>
        </div>

        <div className="st-settings-body">
          <section className="st-set-section">
            <h3>外观与展厅</h3>
            <label className="st-set-row">
              <span>界面明暗</span>
              <select
                aria-label="界面明暗"
                value={prefs.mode}
                onChange={(e) =>
                  onChange("mode", e.target.value as AppPrefs["mode"])
                }
              >
                <option value="light">浅色</option>
                <option value="dark">深色</option>
              </select>
            </label>
            <label className="st-set-row">
              <span>默认主题</span>
              <select
                aria-label="默认主题"
                value={prefs.theme}
                onChange={(e) => onChange("theme", e.target.value as Theme)}
              >
                <option value="default">紫藤</option>
                <option value="lumina">琥珀</option>
                <option value="dashboard">海蓝</option>
                <option value="nebula">鸢尾</option>
              </select>
            </label>
            <label className="st-set-row">
              <span>默认代码语言</span>
              <select
                aria-label="默认代码语言"
                value={prefs.platform}
                onChange={(e) => onChange("platform", e.target.value)}
              >
                <option value="TypeScript">TypeScript</option>
                <option value="React">React</option>
                <option value="原生 JS">原生 JS</option>
              </select>
            </label>
            <label className="st-set-row st-set-toggle">
              <span>暂停界面动效</span>
              <input
                type="checkbox"
                checked={prefs.paused}
                onChange={(e) => onChange("paused", e.target.checked)}
              />
            </label>
          </section>

          <section className="st-set-section">
            <h3>设计工作台</h3>
            <label className="st-set-row">
              <span>画布默认视图</span>
              <select
                aria-label="画布默认视图"
                value={prefs.sketch ? "sketch" : "refined"}
                onChange={(e) =>
                  onChange("sketch", e.target.value === "sketch")
                }
              >
                <option value="sketch">简笔草图</option>
                <option value="refined">精修视图</option>
              </select>
            </label>
            <label className="st-set-row">
              <span>新建画板尺寸</span>
              <select
                aria-label="新建画板尺寸"
                value={prefs.boardPreset}
                onChange={(e) =>
                  onChange(
                    "boardPreset",
                    e.target.value as AppPrefs["boardPreset"],
                  )
                }
              >
                {Object.entries(boardPresets).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="st-set-row st-set-toggle">
              <span>显示背景点阵网格</span>
              <input
                type="checkbox"
                checked={prefs.grid}
                onChange={(e) => onChange("grid", e.target.checked)}
              />
            </label>
            <label className="st-set-row st-set-toggle">
              <span>拖动自动对齐吸附</span>
              <input
                type="checkbox"
                checked={prefs.snap}
                onChange={(e) => onChange("snap", e.target.checked)}
              />
            </label>
            <label className="st-set-row st-set-toggle">
              <span>缩放容器时同步缩放子图层</span>
              <input
                type="checkbox"
                checked={prefs.scaleChildren}
                onChange={(e) => onChange("scaleChildren", e.target.checked)}
              />
            </label>
          </section>

          <section className="st-set-section">
            <h3>本地数据</h3>
            <div className="st-set-stats">
              <span>本机草稿 {draftCount ?? "—"} 份</span>
              <span>已收藏 {savedCount} 项</span>
            </div>
            <div className="st-set-foot">
              <button type="button" className="st-set-reset" onClick={onReset}>
                <RotateCcw size={14} />
                恢复默认偏好
              </button>
              <kbd>Ctrl + ,</kbd>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
}
