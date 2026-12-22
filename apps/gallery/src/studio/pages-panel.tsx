import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
} from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FilePlus2,
  Pencil,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  LayoutTemplate,
} from "lucide-react";
import type { Board } from "./schema";
import { v3PageTemplates } from "./v3-catalog";
import "./v3-ui.css";

export type PageEntry = {
  id: string;
  board: Board;
};

export type PagesPanelProps = {
  pages: PageEntry[];
  activePageId: string;
  onSelect: (id: string) => void;
  onAdd: (template?: Board) => void;
  onRename: (id: string, title: string) => void;
  onDuplicate: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onDelete: (id: string) => void;
  defaultCollapsed?: boolean;
};

/** Lightweight proportional wireframe thumbnail for a Board. */
export function PageThumb({ board }: { board: Board }) {
  const bw = Math.max(1, board.width);
  const bh = Math.max(1, board.height);
  const visible = board.layers.filter((l) => !l.hidden && l.parent === null);
  const isDark =
    board.background.startsWith("#") &&
    parseInt(board.background.slice(1, 3), 16) * 0.299 +
      parseInt(board.background.slice(3, 5), 16) * 0.587 +
      parseInt(board.background.slice(5, 7), 16) * 0.114 <
      110;

  return (
    <div
      className="st-page-thumb"
      data-dark={isDark || undefined}
      aria-hidden="true"
    >
      <svg viewBox={`0 0 ${bw} ${bh}`} preserveAspectRatio="xMidYMid meet">
        <rect
          x="0"
          y="0"
          width={bw}
          height={bh}
          rx={Math.min(bw, bh) * 0.04}
          fill={isDark ? "#1a1d2e" : "#ffffff"}
        />
        {visible.slice(0, 14).map((l) => (
          <rect
            key={l.id}
            x={Math.max(0, l.x)}
            y={Math.max(0, l.y)}
            width={Math.max(bw * 0.04, Math.min(bw, l.w))}
            height={Math.max(bh * 0.03, Math.min(bh, l.h))}
            rx={Math.min(l.radius || 8, Math.min(l.w, l.h) * 0.3)}
            fill={
              l.kind === "button"
                ? "#7c63eb"
                : isDark
                  ? "#323756"
                  : "#eceef8"
            }
            stroke={isDark ? "#525880" : "#c8cde0"}
            strokeWidth={Math.max(6, bw * 0.008)}
          />
        ))}
      </svg>
    </div>
  );
}

export function PagesPanel({
  pages,
  activePageId,
  onSelect,
  onAdd,
  onRename,
  onDuplicate,
  onMove,
  onDelete,
  defaultCollapsed = false,
}: PagesPanelProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [ctx, setCtx] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const addRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ctx && !addMenuOpen) return;
    const onDown = (e: globalThis.MouseEvent) => {
      const target = e.target as Element | null;
      if (ctx && !target?.closest(".st-page-ctx")) setCtx(null);
      if (addMenuOpen && !addRef.current?.contains(target)) setAddMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCtx(null);
        setAddMenuOpen(false);
        setConfirmDeleteId(null);
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [ctx, addMenuOpen]);

  function startRename(page: PageEntry) {
    setEditingId(page.id);
    setDraftTitle(page.board.title || "未命名页面");
    setCtx(null);
  }

  function commitRename() {
    if (!editingId) return;
    const next = draftTitle.trim();
    if (next) onRename(editingId, next);
    setEditingId(null);
  }

  function requestDelete(id: string) {
    setCtx(null);
    if (pages.length <= 1) return;
    const target = pages.find((p) => p.id === id);
    if (target && target.board.layers.length > 0) {
      setConfirmDeleteId(id);
    } else {
      onDelete(id);
    }
  }

  function openContext(e: MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(e.clientX, window.innerWidth - 180);
    const y = Math.min(e.clientY, window.innerHeight - 220);
    setCtx({ id, x: Math.max(8, x), y: Math.max(8, y) });
  }

  function handleDragStart(e: DragEvent, id: string) {
    setDragId(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
  }

  function handleDragOver(e: DragEvent, index: number) {
    if (!dragId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropIndex(index);
  }

  function handleDrop(e: DragEvent, index: number) {
    e.preventDefault();
    if (dragId) onMove(dragId, index);
    setDragId(null);
    setDropIndex(null);
  }

  const ctxPage = ctx ? pages.find((p) => p.id === ctx.id) : undefined;
  const ctxIdx = ctx ? pages.findIndex((p) => p.id === ctx.id) : -1;
  const deletingPage = confirmDeleteId
    ? pages.find((p) => p.id === confirmDeleteId)
    : undefined;

  return (
    <section
      className="st-pages"
      data-collapsed={collapsed || undefined}
      aria-label="页面列表"
    >
      <header className="st-pages-head">
        <button
          type="button"
          className="st-pages-toggle"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? "展开页面列表" : "折叠页面列表"}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
          <span>页面</span>
          <small>{pages.length}</small>
        </button>

        <div className="st-pages-add-wrap" ref={addRef}>
          <button
            type="button"
            className="st-pages-add"
            title="新建空白页"
            aria-label="新建页面"
            onClick={() => onAdd()}
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            className="st-pages-tpl-btn"
            title="从页面模板新建"
            aria-label="从模板新建页面"
            aria-expanded={addMenuOpen}
            onClick={() => setAddMenuOpen((v) => !v)}
          >
            <LayoutTemplate size={13} />
          </button>
          {addMenuOpen && (
            <div className="st-page-popover" role="menu" aria-label="新建页面选项">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  onAdd();
                }}
              >
                <FilePlus2 size={14} />
                <span>空白页面</span>
              </button>
              <hr />
              {v3PageTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAddMenuOpen(false);
                    if (tpl.page) onAdd(tpl.page());
                  }}
                >
                  <LayoutTemplate size={14} />
                  <span>{tpl.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {!collapsed && (
        <ul className="st-pages-list" role="listbox" aria-label="项目页面">
          {pages.map((page, index) => {
            const active = page.id === activePageId;
            const editing = page.id === editingId;
            return (
              <li
                key={page.id}
                className="st-page-item"
                data-active={active || undefined}
                data-drop={dropIndex === index || undefined}
                draggable={!editing}
                onDragStart={(e) => handleDragStart(e, page.id)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={() => {
                  setDragId(null);
                  setDropIndex(null);
                }}
                onDrop={(e) => handleDrop(e, index)}
                onContextMenu={(e) => openContext(e, page.id)}
              >
                <button
                  type="button"
                  className="st-page-row"
                  role="option"
                  aria-selected={active}
                  onClick={() => onSelect(page.id)}
                  onDoubleClick={() => startRename(page)}
                  title={`${page.board.title || "未命名页面"} (${page.board.width}×${page.board.height}) · 双击重命名`}
                >
                  <span className="st-page-dot" aria-hidden="true">
                    {active ? "▪" : "▫"}
                  </span>
                  <PageThumb board={page.board} />
                  {editing ? (
                    <input
                      className="st-page-input"
                      aria-label="页面名称"
                      autoFocus
                      maxLength={100}
                      value={draftTitle}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitRename();
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          setEditingId(null);
                        }
                      }}
                    />
                  ) : (
                    <span className="st-page-meta">
                      <strong>{page.board.title || "未命名页面"}</strong>
                      <small>
                        {page.board.width}×{page.board.height}
                      </small>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {ctx && ctxPage && (
        <div
          className="st-context st-page-ctx"
          role="menu"
          aria-label="页面操作菜单"
          style={{ left: ctx.x, top: ctx.y }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => startRename(ctxPage)}
          >
            <Pencil size={14} />
            <span>重命名</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setCtx(null);
              onDuplicate(ctxPage.id);
            }}
          >
            <Copy size={14} />
            <span>复制页面</span>
          </button>
          <hr />
          <button
            type="button"
            role="menuitem"
            disabled={ctxIdx <= 0}
            onClick={() => {
              setCtx(null);
              onMove(ctxPage.id, ctxIdx - 1);
            }}
          >
            <ArrowUp size={14} />
            <span>上移</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={ctxIdx < 0 || ctxIdx >= pages.length - 1}
            onClick={() => {
              setCtx(null);
              onMove(ctxPage.id, ctxIdx + 1);
            }}
          >
            <ArrowDown size={14} />
            <span>下移</span>
          </button>
          <hr />
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            disabled={pages.length <= 1}
            onClick={() => requestDelete(ctxPage.id)}
          >
            <Trash2 size={14} />
            <span>删除页面</span>
          </button>
        </div>
      )}

      {deletingPage && (
        <div className="st-confirm-bar" role="alertdialog" aria-label="确认删除页面">
          <p>
            删除「{deletingPage.board.title || "未命名页面"}」及其{" "}
            {deletingPage.board.layers.length} 个图层？
          </p>
          <div>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
            >
              取消
            </button>
            <button
              type="button"
              className="is-danger"
              onClick={() => {
                const id = deletingPage.id;
                setConfirmDeleteId(null);
                onDelete(id);
              }}
            >
              确认删除
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
