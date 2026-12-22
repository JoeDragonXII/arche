import { useMemo, useState, type DragEvent } from "react";
import { BookmarkPlus, Pencil, Search, Trash2, X } from "lucide-react";
import type { Board, Layer } from "./schema";
import "./v3-ui.css";

export type SavedBlockEntry = {
  id: string;
  name: string;
  layers: Layer[];
  assets: Board["assets"];
};

export type BlocksPanelProps = {
  blocks: SavedBlockEntry[];
  canSave?: boolean;
  onSave?: () => void;
  onInsert: (block: SavedBlockEntry) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onDragStart?: (e: DragEvent, block: SavedBlockEntry) => void;
};

/** Miniature proportional SVG preview of a saved block's layers. */
export function BlockThumb({ layers }: { layers: Layer[] }) {
  const roots = layers.filter((l) => !l.hidden);
  if (!roots.length) {
    return <div className="st-block-thumb is-empty" aria-hidden="true" />;
  }
  const minX = Math.min(...roots.map((l) => l.x));
  const minY = Math.min(...roots.map((l) => l.y));
  const maxX = Math.max(...roots.map((l) => l.x + l.w));
  const maxY = Math.max(...roots.map((l) => l.y + l.h));
  const w = Math.max(24, maxX - minX);
  const h = Math.max(24, maxY - minY);
  const pad = Math.max(w, h) * 0.08;

  return (
    <div className="st-block-thumb" aria-hidden="true">
      <svg
        viewBox={`${minX - pad} ${minY - pad} ${w + pad * 2} ${h + pad * 2}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {roots.slice(0, 16).map((l) => (
          <rect
            key={l.id}
            x={l.x}
            y={l.y}
            width={Math.max(8, l.w)}
            height={Math.max(8, l.h)}
            rx={Math.min(l.radius || 6, Math.min(l.w, l.h) * 0.35)}
            fill={
              l.kind === "button"
                ? "#7c63eb"
                : l.kind === "text"
                  ? "#c8cde0"
                  : "#ffffff"
            }
            stroke={l.kind === "button" ? "#6854e6" : "#b9bfd6"}
            strokeWidth={Math.max(1.5, Math.max(w, h) * 0.012)}
          />
        ))}
      </svg>
    </div>
  );
}

export function BlocksPanel({
  blocks,
  canSave = false,
  onSave,
  onInsert,
  onRename,
  onDelete,
  onDragStart,
}: BlocksPanelProps) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return blocks;
    return blocks.filter((b) => b.name.toLowerCase().includes(q));
  }, [blocks, query]);

  function startEdit(block: SavedBlockEntry) {
    setEditingId(block.id);
    setDraft(block.name);
  }

  function commitEdit() {
    if (!editingId) return;
    const next = draft.trim();
    if (next) onRename(editingId, next);
    setEditingId(null);
  }

  return (
    <section className="st-blocks" aria-label="我的组合">
      <header className="st-blocks-head">
        <h3>
          我的组合
          <small>{blocks.length}</small>
        </h3>
        {onSave && (
          <button
            type="button"
            className="st-blocks-save"
            disabled={!canSave}
            onClick={onSave}
            title={
              canSave ? "将当前选中组件保存为组合" : "请先在画布选中组件"
            }
          >
            <BookmarkPlus size={14} />
            <span>存为组合</span>
          </button>
        )}
      </header>

      {blocks.length > 3 && (
        <label className="st-blocks-search">
          <Search size={13} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索我的组合…"
            aria-label="搜索我的组合"
          />
          {query && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => setQuery("")}
            >
              <X size={12} />
            </button>
          )}
        </label>
      )}

      {blocks.length === 0 ? (
        <div className="st-blocks-empty">
          <p>选中画布组件后右键「保存为组合」，即可跨页面复用</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="st-blocks-empty">
          <p>未找到匹配的组合</p>
        </div>
      ) : (
        <div className="st-blocks-grid">
          {filtered.map((block) => {
            const editing = editingId === block.id;
            return (
              <div
                key={block.id}
                className="st-block-card"
                draggable={!editing}
                onDragStart={(e) => onDragStart?.(e, block)}
              >
                <button
                  type="button"
                  className="st-block-pick"
                  onClick={() => onInsert(block)}
                  title={`点击或拖入画布插入「${block.name}」`}
                >
                  <BlockThumb layers={block.layers} />
                </button>
                <div className="st-block-foot">
                  {editing ? (
                    <input
                      className="st-block-input"
                      aria-label="组合名称"
                      autoFocus
                      maxLength={80}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitEdit();
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          setEditingId(null);
                        }
                      }}
                    />
                  ) : (
                    <span
                      className="st-block-name"
                      onDoubleClick={() => startEdit(block)}
                      title={`${block.name} · 双击重命名`}
                    >
                      {block.name}
                    </span>
                  )}
                  <div className="st-block-actions">
                    <button
                      type="button"
                      aria-label={`重命名 ${block.name}`}
                      title="重命名"
                      onClick={() => startEdit(block)}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="is-danger"
                      aria-label={`删除 ${block.name}`}
                      title="删除组合"
                      onClick={() => onDelete(block.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
