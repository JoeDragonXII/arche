import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileJson,
  FilePlus2,
  FolderOpen,
  Info,
  Keyboard,
  LayoutTemplate,
  LogOut,
  PanelsTopLeft,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { DesktopActions, DesktopState } from "../contract";
import { ArcheAppIcon } from "./BrandIcon";
import type { DesktopModalKind } from "./FileMenu";
import {
  basename,
  compactPath,
  dirname,
  formatFullTime,
  formatTime,
  stripExtension,
} from "./format";

type WelcomeProps = {
  state: DesktopState;
  actions: DesktopActions;
  onOpenModal: (kind: Exclude<DesktopModalKind, null>) => void;
};

export function WelcomeScreen({ state, actions, onOpenModal }: WelcomeProps) {
  const [query, setQuery] = useState("");
  const busy = state.busy;
  const blocked = busy || !!state.recovery;

  const missingItems = useMemo(
    () => state.recent.filter((item) => item.missing),
    [state.recent],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.recent;
    return state.recent.filter((item) => {
      const title = (item.title || stripExtension(basename(item.path))).toLowerCase();
      return title.includes(q) || item.path.toLowerCase().includes(q);
    });
  }, [state.recent, query]);

  const clearMissing = () => {
    for (const item of missingItems) {
      actions.removeRecent(item.path);
    }
  };

  return (
    <div
      className="dt-portal dt-welcome"
      role="region"
      aria-label="太初 · Archē 欢迎首页"
    >
      <div className="dt-welcome-shell">
        <section className="dt-welcome-rail" aria-label="快速开始">
          <header className="dt-welcome-brand">
            <ArcheAppIcon size={46} />
            <div>
              <div className="dt-welcome-name">
                <h1>太初 · Archē</h1>
                <span className="dt-version-pill">v{state.version || "0.1.0"}</span>
              </div>
              <p>简笔搭布局，离线稳保存，一键交付 AI</p>
            </div>
          </header>

          <div className="dt-welcome-actions">
            <button
              type="button"
              className="dt-action-primary"
              disabled={blocked}
              onClick={actions.newProject}
            >
              <span className="dt-action-icon">
                <FilePlus2 size={18} />
              </span>
              <span className="dt-action-text">
                <strong>新建空白项目</strong>
                <small>从简笔自由画板开始搭建</small>
              </span>
              <kbd>Ctrl+N</kbd>
            </button>

            <button
              type="button"
              className="dt-action-card"
              disabled={blocked}
              onClick={actions.open}
            >
              <span className="dt-action-icon">
                <FolderOpen size={18} />
              </span>
              <span className="dt-action-text">
                <strong>打开本地文件…</strong>
                <small>打开本地 .arche 项目文件</small>
              </span>
              <kbd>Ctrl+O</kbd>
            </button>

            <div className="dt-action-pair">
              <button
                type="button"
                className="dt-action-mini"
                disabled={blocked}
                onClick={actions.openExample}
              >
                <PanelsTopLeft size={16} />
                <span>双卡片示例</span>
              </button>
              <button
                type="button"
                className="dt-action-mini"
                disabled={blocked}
                onClick={actions.showProjects}
              >
                <LayoutTemplate size={16} />
                <span>模板与导入</span>
              </button>
            </div>
          </div>

          <div className="dt-welcome-meta">
            <div
              className="dt-offline-chip"
              data-autosave={state.settings.autosave ? "on" : "off"}
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span>
                离线桌面版 ·{" "}
                {state.settings.autosave ? "已开启自动恢复" : "已暂停自动恢复"}
              </span>
            </div>
          </div>

          <footer className="dt-welcome-foot">
            <button
              type="button"
              className="dt-foot-btn"
              onClick={() => onOpenModal("settings")}
            >
              <Settings size={15} />
              <span>桌面设置</span>
            </button>
            <button
              type="button"
              className="dt-foot-btn"
              onClick={() => onOpenModal("shortcuts")}
            >
              <Keyboard size={15} />
              <span>快捷键</span>
            </button>
            <button
              type="button"
              className="dt-foot-btn"
              onClick={() => onOpenModal("about")}
            >
              <Info size={15} />
              <span>关于</span>
            </button>
            <button
              type="button"
              className="dt-foot-btn dt-foot-quit"
              disabled={busy}
              onClick={actions.close}
            >
              <LogOut size={15} />
              <span>退出</span>
            </button>
          </footer>
        </section>

        <section className="dt-welcome-main" aria-label="最近项目与恢复">
          {state.recovery && (
            <div className="dt-recovery-card" role="alertdialog" aria-label="异常退出恢复提示">
              <div className="dt-recovery-head">
                <RotateCcw size={16} aria-hidden="true" />
                <strong>检测到未正常关闭的本地恢复草稿</strong>
              </div>
              <p className="dt-recovery-meta">
                「{state.recovery.title || "未命名设计"}」 · 保存于{" "}
                <time title={formatFullTime(state.recovery.updated)}>
                  {formatTime(state.recovery.updated)}
                </time>
              </p>
              <div className="dt-recovery-actions">
                <button
                  type="button"
                  className="dt-btn dt-btn-primary"
                  disabled={busy}
                  onClick={actions.recover}
                >
                  <RotateCcw size={14} />
                  <span>恢复草稿</span>
                </button>
                <button
                  type="button"
                  className="dt-btn dt-btn-ghost"
                  disabled={busy}
                  onClick={actions.discardRecovery}
                >
                  放弃恢复
                </button>
              </div>
            </div>
          )}

          {state.error && (
            <div className="dt-inline-alert dt-welcome-error" role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{state.error}</span>
              <button
                type="button"
                className="dt-icon-btn"
                aria-label="关闭错误提示"
                onClick={actions.dismissError}
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="dt-recent-header">
            <div className="dt-recent-title">
              <Clock size={15} aria-hidden="true" />
              <h2>最近项目</h2>
              <span className="dt-count-pill">{state.recent.length}</span>
            </div>

            <div className="dt-recent-tools">
              {missingItems.length > 0 && (
                <button
                  type="button"
                  className="dt-link-btn"
                  disabled={busy}
                  onClick={clearMissing}
                >
                  清除失效路径 ({missingItems.length})
                </button>
              )}
              {state.recent.length > 4 && (
                <label className="dt-search-box">
                  <Search size={13} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="筛选最近项目"
                    placeholder="搜索文件名或路径…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              )}
            </div>
          </div>

          {state.recent.length === 0 ? (
            <div className="dt-empty-recent" data-state="empty">
              <div className="dt-empty-glyph" aria-hidden="true">
                <FileJson size={28} />
              </div>
              <h3>还没有最近打开的项目</h3>
              <p>
                新建一个画板开始搭布局，或直接把本地 <code>.arche</code> /{" "}
                <code>.json</code> 设计文件拖进窗口打开。
              </p>
              <div className="dt-empty-actions">
                <button
                  type="button"
                  className="dt-btn dt-btn-primary"
                  disabled={blocked}
                  onClick={actions.newProject}
                >
                  <FilePlus2 size={14} />
                  <span>新建空白项目</span>
                </button>
                <button
                  type="button"
                  className="dt-btn dt-btn-ghost"
                  disabled={blocked}
                  onClick={actions.openExample}
                >
                  <span>打开示例</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="dt-empty-recent" data-state="no-match">
              <h3>没有匹配的最近项目</h3>
              <p>试试清除搜索关键词，或直接打开本地磁盘文件。</p>
              <button
                type="button"
                className="dt-btn dt-btn-ghost"
                onClick={() => setQuery("")}
              >
                清除筛选
              </button>
            </div>
          ) : (
            <ul className="dt-recent-list" aria-label="最近项目列表">
              {filtered.map((entry) => {
                const name =
                  entry.title?.trim() || stripExtension(basename(entry.path));
                const folder = dirname(entry.path);
                return (
                  <li
                    key={entry.path}
                    className="dt-recent-item"
                    data-missing={entry.missing ? "true" : undefined}
                  >
                    {entry.missing ? (
                      <div className="dt-recent-missing-row" title={entry.path}>
                        <div className="dt-recent-icon dt-recent-icon-warn">
                          <AlertTriangle size={17} aria-hidden="true" />
                        </div>
                        <div className="dt-recent-info">
                          <div className="dt-recent-line">
                            <strong>{name}</strong>
                            <span className="dt-missing-badge">
                              <AlertTriangle size={11} aria-hidden="true" />
                              路径已失效
                            </span>
                          </div>
                          <span className="dt-recent-path">
                            原路径文件可能已移动或删除 · {compactPath(entry.path, 48)}
                          </span>
                        </div>
                        <div className="dt-recent-missing-ops">
                          <button
                            type="button"
                            className="dt-mini-op"
                            disabled={blocked}
                            onClick={actions.open}
                          >
                            重新选择
                          </button>
                          <button
                            type="button"
                            className="dt-mini-op dt-mini-op-danger"
                            aria-label={`移除失效项目 ${name}`}
                            disabled={busy}
                            onClick={() => actions.removeRecent(entry.path)}
                          >
                            移除
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="dt-recent-valid-row">
                        <button
                          type="button"
                          className="dt-recent-open"
                          disabled={blocked}
                          title={entry.path}
                          onClick={() => actions.openRecent(entry.path)}
                        >
                          <span className="dt-recent-icon" aria-hidden="true">
                            <FileJson size={17} />
                          </span>
                          <span className="dt-recent-info">
                            <span className="dt-recent-line">
                              <strong>{name}</strong>
                              <time title={formatFullTime(entry.updated)}>
                                {formatTime(entry.updated)}
                              </time>
                            </span>
                            <span className="dt-recent-path">
                              {folder ? compactPath(folder, 52) : entry.path}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="dt-recent-remove"
                          title="从最近列表移除（不删除磁盘文件）"
                          aria-label={`从最近列表移除 ${name}`}
                          disabled={busy}
                          onClick={() => actions.removeRecent(entry.path)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
