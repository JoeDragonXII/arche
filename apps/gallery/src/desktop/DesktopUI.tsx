import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  CircleDot,
  FileUp,
  HardDrive,
  LoaderCircle,
  Menu,
  RotateCcw,
  Save,
  SaveAll,
  X,
} from "lucide-react";
import type { DesktopProps } from "./contract";
import { ArcheAppIcon, ArcheMark } from "./ui/BrandIcon";
import { DesktopModals } from "./ui/Dialogs";
import { FileMenu, type DesktopModalKind } from "./ui/FileMenu";
import {
  documentTitle,
  formatFullTime,
  formatTime,
  saveStatusInfo,
  type SaveStatusKind,
} from "./ui/format";
import { SplashScreen } from "./ui/SplashScreen";
import { WelcomeScreen } from "./ui/WelcomeScreen";
import "./desktop.css";

function StatusGlyph({ kind }: { kind: SaveStatusKind }) {
  switch (kind) {
    case "error":
      return <AlertTriangle size={14} aria-hidden="true" />;
    case "saving":
    case "busy":
      return <LoaderCircle size={14} className="dt-spin" aria-hidden="true" />;
    case "dirty":
      return <CircleDot size={13} aria-hidden="true" />;
    case "saved":
      return <Check size={14} aria-hidden="true" />;
    case "draft":
      return <HardDrive size={13} aria-hidden="true" />;
  }
}

export function DesktopUI({ state, actions }: DesktopProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<DesktopModalKind>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const openModal = useCallback(
    (kind: Exclude<DesktopModalKind, null>) => setModal(kind),
    [],
  );

  // Close transient file menu when entering splash or welcome screen
  useEffect(() => {
    if (state.booting || state.welcome) {
      setMenuOpen(false);
    }
  }, [state.booting, state.welcome]);

  const title = documentTitle(state);
  const status = saveStatusInfo(state);
  const saveDisabled = state.busy || state.saving;
  const showEditorOverlays = !state.booting && !state.welcome;

  return (
    <>
      <div className="dt-bar" data-busy={state.busy ? "true" : undefined}>
        <button
          type="button"
          className="dt-brand-btn"
          aria-label="欢迎首页"
          title="返回欢迎首页"
          disabled={state.busy}
          onClick={actions.showWelcome}
        >
          <ArcheMark size={24} />
        </button>

        <button
          ref={menuTriggerRef}
          type="button"
          className="dt-menu-trigger"
          aria-label="文件菜单"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="文件菜单"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <Menu size={15} className="dt-menu-icon" aria-hidden="true" />
          <span className="dt-menu-text">文件</span>
          <ChevronDown
            size={13}
            className={menuOpen ? "dt-chevron-open" : undefined}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          className="dt-doc-pill"
          aria-label={
            state.dirty
              ? `当前文档：${title}（有未保存修改），点击查看项目信息与快照`
              : `当前文档：${title}，点击查看项目信息与快照`
          }
          title={
            state.path
              ? `${title}\n${state.path}`
              : `${title} · 尚未保存到本地磁盘`
          }
          disabled={state.busy}
          onClick={actions.showProjects}
        >
          <b className="dt-doc-name">{title}</b>
          {state.dirty && (
            <span
              className="dt-dirty-dot"
              aria-hidden="true"
              title="有未保存修改"
            />
          )}
        </button>

        <button
          type="button"
          className="dt-save-btn"
          data-dirty={state.dirty ? "true" : undefined}
          aria-label={state.saving ? "正在保存" : "保存 (Ctrl+S)"}
          title={state.saving ? "正在保存…" : "保存 (Ctrl+S)"}
          disabled={saveDisabled}
          onClick={actions.save}
        >
          {state.saving ? (
            <LoaderCircle size={15} className="dt-spin" aria-hidden="true" />
          ) : (
            <Save size={15} aria-hidden="true" />
          )}
        </button>

        {status.kind === "error" ? (
          <button
            type="button"
            className="dt-status-pill"
            data-kind="error"
            role="status"
            aria-live="polite"
            title={status.detail}
            disabled={saveDisabled}
            onClick={actions.save}
          >
            <StatusGlyph kind="error" />
            <span className="dt-status-text">{status.label}</span>
          </button>
        ) : (
          <span
            className="dt-status-pill"
            data-kind={status.kind}
            role="status"
            aria-live="polite"
            title={status.detail}
            aria-label={`${status.label}：${status.detail}`}
          >
            <StatusGlyph kind={status.kind} />
            <span className="dt-status-text">{status.label}</span>
          </span>
        )}
      </div>

      <FileMenu
        open={menuOpen}
        anchorEl={menuTriggerRef.current}
        state={state}
        actions={actions}
        onClose={closeMenu}
        onOpenModal={openModal}
      />

      {state.booting &&
        createPortal(<SplashScreen version={state.version} />, document.body)}

      {!state.booting &&
        state.welcome &&
        createPortal(
          <WelcomeScreen
            state={state}
            actions={actions}
            onOpenModal={openModal}
          />,
          document.body,
        )}

      {showEditorOverlays &&
        state.recovery &&
        createPortal(
          <div
            className="dt-portal dt-floating-banner dt-recovery-banner"
            role="alertdialog"
            aria-label="发现未正常关闭的恢复草稿"
          >
            <RotateCcw
              size={16}
              className="dt-banner-icon"
              aria-hidden="true"
            />
            <div className="dt-banner-copy">
              <strong>发现可恢复草稿</strong>
              <span>
                「{state.recovery.title || "未命名设计"}」保存于{" "}
                <time title={formatFullTime(state.recovery.updated)}>
                  {formatTime(state.recovery.updated)}
                </time>
              </span>
            </div>
            <div className="dt-banner-actions">
              <button
                type="button"
                className="dt-btn dt-btn-primary dt-btn-sm"
                disabled={state.busy}
                onClick={actions.recover}
              >
                恢复草稿
              </button>
              <button
                type="button"
                className="dt-btn dt-btn-ghost dt-btn-sm"
                disabled={state.busy}
                onClick={actions.discardRecovery}
              >
                放弃
              </button>
            </div>
          </div>,
          document.body,
        )}

      {showEditorOverlays &&
        state.error &&
        createPortal(
          <div
            className="dt-portal dt-floating-banner dt-error-banner"
            data-offset={state.recovery ? "stacked" : undefined}
            role="alert"
            aria-live="assertive"
          >
            <AlertTriangle
              size={16}
              className="dt-banner-icon"
              aria-hidden="true"
            />
            <div className="dt-banner-copy">
              <strong>文件操作未完成</strong>
              <span>{state.error}</span>
            </div>
            <div className="dt-banner-actions">
              {state.saveError && (
                <button
                  type="button"
                  className="dt-btn dt-btn-danger dt-btn-sm"
                  disabled={saveDisabled}
                  onClick={actions.save}
                >
                  <Save size={13} />
                  <span>重试保存</span>
                </button>
              )}
              {state.saveError && (
                <button
                  type="button"
                  className="dt-btn dt-btn-ghost dt-btn-sm"
                  disabled={saveDisabled}
                  onClick={actions.saveAs}
                >
                  <SaveAll size={13} />
                  <span>另存为…</span>
                </button>
              )}
              <button
                type="button"
                className="dt-icon-btn"
                aria-label="关闭错误提示"
                onClick={actions.dismissError}
              >
                <X size={14} />
              </button>
            </div>
          </div>,
          document.body,
        )}

      {!state.booting &&
        state.draggingFile &&
        createPortal(
          <div
            className="dt-portal dt-drop-overlay"
            role="status"
            aria-live="polite"
            aria-label="松开鼠标即可打开设计文件"
          >
            <div className="dt-drop-card">
              <div className="dt-drop-visual">
                <ArcheAppIcon size={48} />
                <span className="dt-drop-badge" aria-hidden="true">
                  <FileUp size={15} strokeWidth={2.2} />
                </span>
              </div>
              <strong>松开即可打开 Archē 设计文件</strong>
              <span>支持本地 .arche 与导出的 .json 文件</span>
            </div>
          </div>,
          document.body,
        )}

      {createPortal(
        <DesktopModals
          active={modal}
          state={state}
          actions={actions}
          onClose={() => setModal(null)}
          onSwitch={openModal}
        />,
        document.body,
      )}
    </>
  );
}

export default DesktopUI;
