import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Wireframe } from "./wireframes";
import { BlockThumb, type SavedBlockEntry } from "./blocks-panel";
import {
  searchV3Items,
  v3Categories,
  type V3CatalogItem,
} from "./v3-catalog";
import "./v3-ui.css";

export type QuickInsertPick =
  | { kind: "catalog"; item: V3CatalogItem }
  | { kind: "block"; block: SavedBlockEntry };

export type QuickInsertProps = {
  open: boolean;
  blocks?: SavedBlockEntry[];
  onPick: (pick: QuickInsertPick) => void;
  onClose: () => void;
};

/** Returns true when `/` should open the quick component picker (disabled while typing). */
export function shouldOpenQuickInsert(e: KeyboardEvent): boolean {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
    return false;
  }
  const el = e.target as HTMLElement | null;
  if (!el) return true;
  if (el.isContentEditable) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return false;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    if (type !== "checkbox" && type !== "button" && type !== "submit") {
      return false;
    }
  }
  return true;
}

const catLabel = new Map<string, string>(
  v3Categories.map((c) => [c.id, c.label]),
);

export function QuickInsert({
  open,
  blocks = [],
  onPick,
  onClose,
}: QuickInsertProps) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const entries = useMemo<QuickInsertPick[]>(() => {
    const q = query.trim().toLowerCase();
    const matchedBlocks: QuickInsertPick[] = blocks
      .filter((b) => !q || b.name.toLowerCase().includes(q))
      .map((block) => ({ kind: "block", block }));
    const matchedCatalog: QuickInsertPick[] = searchV3Items(query).map(
      (item) => ({ kind: "catalog", item }),
    );
    return [...matchedBlocks, ...matchedCatalog];
  }, [blocks, query]);

  const safeIdx = entries.length ? Math.min(activeIdx, entries.length - 1) : -1;

  if (!open) return null;

  return (
    <div
      className="st-quick-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="快捷组件选择器"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="st-quick-panel">
        <div className="st-quick-head">
          <Search size={16} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            placeholder="输入组件、页面模板或我的组合名称…"
            aria-label="搜索要插入的组件"
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) =>
                  entries.length ? (i + 1) % entries.length : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) =>
                  entries.length
                    ? (i - 1 + entries.length) % entries.length
                    : 0,
                );
              } else if (e.key === "Enter" && safeIdx >= 0) {
                e.preventDefault();
                onPick(entries[safeIdx]);
                onClose();
              }
            }}
          />
          <button
            type="button"
            className="st-quick-close"
            aria-label="关闭"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <ul className="st-quick-list" role="listbox">
          {entries.length === 0 ? (
            <li className="st-quick-empty">没有找到匹配的组件或组合</li>
          ) : (
            entries.map((entry, idx) => {
              const selected = idx === safeIdx;
              const isBlock = entry.kind === "block";
              const key = isBlock
                ? `blk-${entry.block.id}`
                : `cat-${entry.item.id}`;
              const title = isBlock ? entry.block.name : entry.item.name;
              const badge = isBlock
                ? "我的组合"
                : (catLabel.get(entry.item.category) ?? "");
              const hint = isBlock
                ? `${entry.block.layers.length} 个图层`
                : entry.item.hint;

              return (
                <li key={key}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className="st-quick-item"
                    data-active={selected || undefined}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      onPick(entry);
                      onClose();
                    }}
                  >
                    <span className="st-quick-thumb">
                      {isBlock ? (
                        <BlockThumb layers={entry.block.layers} />
                      ) : (
                        <Wireframe item={entry.item.id} />
                      )}
                    </span>
                    <span className="st-quick-copy">
                      <strong>{title}</strong>
                      <small>{hint}</small>
                    </span>
                    <span className="st-quick-badge">{badge}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <footer className="st-quick-foot">
          <span>↑↓ 选择</span>
          <span>Enter 插入</span>
          <span>Esc 关闭</span>
        </footer>
      </div>
    </div>
  );
}
