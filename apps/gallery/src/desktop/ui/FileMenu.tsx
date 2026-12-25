import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  FilePlus2,
  FolderOpen,
  Home,
  Info,
  Keyboard,
  LayoutTemplate,
  LogOut,
  PanelsTopLeft,
  Save,
  SaveAll,
  Settings,
  Upload,
} from "lucide-react";
import type { DesktopActions, DesktopState } from "../contract";
import { basename, compactPath, stripExtension } from "./format";

export type DesktopModalKind = "settings" | "about" | "shortcuts" | null;

type FileMenuProps = {
  open: boolean;
  anchorEl: HTMLElement | null;
  state: DesktopState;
  actions: DesktopActions;
  onClose: () => void;
  onOpenModal: (kind: Exclude<DesktopModalKind, null>) => void;
};

const CLOSE_MS = 145;
const OPEN_MS = 195;

function reducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function FileMenu({
  open,
  anchorEl,
  state,
  actions,
  onClose,
  onOpenModal,
}: FileMenuProps) {
  const [mounted, setMounted] = useState(open);
  const [phase, setPhase] = useState<"opening" | "open" | "closing">(
    open ? "opening" : "closing",
  );
  const [entered, setEntered] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [pos, setPos] = useState({ left: 12, top: 52, maxHeight: 520 });
  const menuRef = useRef<HTMLDivElement>(null);
  const openSeq = useRef(0);

  // Sync mount & directional drawer open/close lifecycle
  useEffect(() => {
    if (open) {
      openSeq.current += 1;
      setMounted(true);
      setRecentOpen(false);
      if (reducedMotion()) {
        setEntered(true);
        setPhase("open");
        return;
      }
      setEntered(false);
      setPhase("opening");
      let timer = 0;
      const raf1 = requestAnimationFrame(() => {
        setEntered(true);
        timer = window.setTimeout(() => setPhase("open"), OPEN_MS);
      });
      return () => {
        cancelAnimationFrame(raf1);
        window.clearTimeout(timer);
      };
    }

    if (!mounted) return;
    if (reducedMotion()) {
      setEntered(false);
      setMounted(false);
      return;
    }
    setPhase("closing");
    setEntered(false);
    const timer = window.setTimeout(() => setMounted(false), CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  // Anchor to the File trigger button and clamp inside viewport
  useLayoutEffect(() => {
    if (!mounted || !anchorEl) return;
    const update = () => {
      const rect = anchorEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const menuWidth = Math.min(268, vw - 16);
      const left = Math.max(8, Math.min(rect.left, vw - menuWidth - 8));
      const top = Math.min(rect.bottom + 6, vh - 120);
      const maxHeight = Math.max(180, vh - top - 12);
      setPos({ left, top, maxHeight });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [mounted, anchorEl]);

  // Focus first enabled item on open; close on outside pointerdown or window blur
  useEffect(() => {
    if (!open || !mounted) return;
    const raf = requestAnimationFrame(() => {
      const first = menuRef.current?.querySelector<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      );
      first?.focus();
    });
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      onClose();
    };
    const onBlur = () => onClose();
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("blur", onBlur);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("blur", onBlur);
    };
  }, [open, mounted, anchorEl, onClose]);

  if (!mounted) return null;

  const busy = state.busy;
  const saveDisabled = state.busy || state.saving;
  const recentTop = state.recent.slice(0, 6);

  const run = (fn: () => void) => {
    onClose();
    fn();
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    // Editing shortcuts such as Delete must not reach the canvas behind the menu.
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      anchorEl?.focus();
      return;
    }
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === "Tab") {
      onClose();
    }
  };

  return createPortal(
    <div
      ref={menuRef}
      className="dt-portal dt-menu"
      role="menu"
      aria-label="文件菜单"
      data-state={phase}
      data-entered={entered ? "true" : "false"}
      data-open-seq={openSeq.current}
      style={{
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        ["--dt-menu-max-h" as string]: `${pos.maxHeight}px`,
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="dt-menu-drawer">
        <span className="dt-menu-track" aria-hidden="true" />
        <div className="dt-menu-body">
          <div className="dt-menu-head">
            <span>文件与项目</span>
            <small>v{state.version || "0.1.0"}</small>
          </div>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={busy}
            onClick={() => run(actions.showWelcome)}
          >
            <Home size={15} />
            <span className="dt-menu-label">欢迎首页</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={busy}
            onClick={() => run(actions.newProject)}
          >
            <FilePlus2 size={15} />
            <span className="dt-menu-label">新建空白项目</span>
            <kbd>Ctrl+N</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={busy}
            onClick={() => run(actions.openExample)}
          >
            <PanelsTopLeft size={15} />
            <span className="dt-menu-label">打开双卡片示例</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={busy}
            onClick={() => run(actions.open)}
          >
            <FolderOpen size={15} />
            <span className="dt-menu-label">打开本地文件…</span>
            <kbd>Ctrl+O</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            aria-expanded={recentOpen}
            disabled={busy}
            onClick={() => setRecentOpen((v) => !v)}
          >
            <Clock size={15} />
            <span className="dt-menu-label">最近项目</span>
            <span className="dt-menu-count">{state.recent.length}</span>
            <ChevronRight
              size={14}
              className={recentOpen ? "dt-chevron-open" : undefined}
            />
          </button>

          {recentOpen && (
            <div className="dt-menu-recent" role="group" aria-label="最近打开的项目">
              {recentTop.length === 0 ? (
                <div className="dt-menu-empty">暂无最近打开的本地文件</div>
              ) : (
                recentTop.map((entry) => (
                  <button
                    key={entry.path}
                    type="button"
                    role="menuitem"
                    className="dt-menu-recent-item"
                    data-missing={entry.missing ? "true" : undefined}
                    disabled={busy}
                    title={
                      entry.missing
                        ? `路径已失效：${entry.path}`
                        : entry.path
                    }
                    onClick={() =>
                      run(() =>
                        entry.missing
                          ? actions.showWelcome()
                          : actions.openRecent(entry.path),
                      )
                    }
                  >
                    <span className="dt-menu-recent-title">
                      {entry.missing && (
                        <AlertTriangle
                          size={13}
                          className="dt-warn-icon"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {entry.title || stripExtension(basename(entry.path))}
                      </span>
                    </span>
                    <small>
                      {entry.missing
                        ? "路径已失效"
                        : compactPath(entry.path, 32)}
                    </small>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="dt-menu-sep" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={saveDisabled}
            onClick={() => run(actions.save)}
          >
            <Save size={15} />
            <span className="dt-menu-label">
              {state.saving ? "正在保存…" : "保存"}
            </span>
            <kbd>Ctrl+S</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={saveDisabled}
            onClick={() => run(actions.saveAs)}
          >
            <SaveAll size={15} />
            <span className="dt-menu-label">另存为…</span>
            <kbd>Ctrl+Shift+S</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={busy}
            onClick={() => run(actions.showProjects)}
          >
            <LayoutTemplate size={15} />
            <span className="dt-menu-label">草稿、模板与 JSON 导入…</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            disabled={busy}
            onClick={() => run(actions.showHandoff)}
          >
            <Upload size={15} />
            <span className="dt-menu-label">导出与 AI 交付…</span>
          </button>

          <div className="dt-menu-sep" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            onClick={() => run(() => onOpenModal("settings"))}
          >
            <Settings size={15} />
            <span className="dt-menu-label">桌面设置与自动恢复…</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            onClick={() => run(() => onOpenModal("shortcuts"))}
          >
            <Keyboard size={15} />
            <span className="dt-menu-label">快捷键一览</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item"
            onClick={() => run(() => onOpenModal("about"))}
          >
            <Info size={15} />
            <span className="dt-menu-label">关于 Archē</span>
          </button>

          <div className="dt-menu-sep" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="dt-menu-item dt-menu-danger"
            disabled={busy}
            onClick={() => run(actions.close)}
          >
            <LogOut size={15} />
            <span className="dt-menu-label">退出 Archē</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
