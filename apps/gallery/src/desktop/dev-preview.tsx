import { useEffect, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import {
  CircleHelp,
  GitBranch,
  Pause,
  Play,
  Plus,
  Settings,
  Upload,
} from "lucide-react";
import "../styles.css";
import "../studio/studio.css";
import DesktopUI from "./DesktopUI";
import { IsolatedDesktopAdapter } from "./dev-adapter";
import { UnsavedConfirmDialog } from "./ui/UnsavedConfirmDialog";

const params = new URLSearchParams(window.location.search);
const initialScenario = params.get("scenario") ?? "welcome";
const adapter = new IsolatedDesktopAdapter(initialScenario);

declare global {
  interface Window {
    __ARCHE_DEV__?: IsolatedDesktopAdapter;
  }
}
window.__ARCHE_DEV__ = adapter;

function DevPreviewApp() {
  const state = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const { desktop, confirm } = state;
  const board =
    desktop.snapshot.pages.find((p) => p.id === desktop.snapshot.activePageId)
      ?.board ?? desktop.snapshot.pages[0].board;

  // Emulate host-owned desktop file shortcuts in browser preview
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === "s") {
        e.preventDefault();
        if (e.shiftKey) adapter.actions.saveAs();
        else adapter.actions.save();
      } else if (k === "n") {
        e.preventDefault();
        adapter.actions.newProject();
      } else if (k === "o") {
        e.preventDefault();
        adapter.actions.open();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="st-studio" data-grid="true">
      <div className="st-head">
        <DesktopUI state={desktop} actions={adapter.actions} />
        <div className="st-actions">
          <button
            type="button"
            className="st-desktop"
            aria-label="设置"
            title="设置 (Ctrl+,)"
            onClick={adapter.actions.showSettings}
          >
            <Settings />
          </button>
          <button
            type="button"
            className="st-desktop"
            aria-label="快捷操作"
            title="快捷操作 (?)"
            onClick={() => {}}
          >
            <CircleHelp />
          </button>
          <button type="button" aria-label="暂停动效" title="暂停动效">
            <Pause />
          </button>
          <i />
          <div className="st-mode-switch" role="group" aria-label="画布视图模式">
            <button type="button" aria-pressed="true">
              简笔
            </button>
            <button type="button" aria-pressed="false">
              精修
            </button>
          </div>
          <button type="button" className="af-enter" aria-label="流程">
            <GitBranch />
            <span>流程</span>
          </button>
          <button type="button" className="st-preview" aria-label="预览">
            <Play />
            <span>预览</span>
          </button>
          <button
            type="button"
            className="st-primary"
            aria-label="导出"
            onClick={adapter.actions.showHandoff}
          >
            <Upload />
            <span>导出</span>
          </button>
        </div>
      </div>

      <div className="st-work" style={{ marginBottom: 20 }}>
        <aside className="st-rail st-library" style={{ padding: 14, gap: 10 }}>
          <h3 style={{ margin: 0 }}>浏览器隔离预览画布</h3>
          <p style={{ margin: 0, fontSize: 12, color: "#6c7084", lineHeight: 1.5 }}>
            当前为独立开发适配器，用于验证 DesktopUI 视觉与全流程交互；正式桌面版由原生壳接管读写与关闭保护。
          </p>
          <button
            type="button"
            data-testid="dev-add-layer"
            className="dt-btn dt-btn-primary"
            onClick={() => adapter.editCanvas(`按钮 ${board.layers.length + 1}`)}
          >
            <Plus size={14} />
            <span>模拟画布编辑 (+1 图层)</span>
          </button>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span>文档名称</span>
            <input
              data-testid="dev-title-input"
              value={desktop.snapshot.title}
              onChange={(e) => adapter.renameTitle(e.target.value)}
              style={{
                border: "1px solid #e5e6ee",
                borderRadius: 8,
                padding: "6px 9px",
                background: "#fafbfe",
              }}
            />
          </label>
        </aside>

        <main
          className="st-bed"
          style={{
            display: "grid",
            placeItems: "center",
            padding: 24,
          }}
        >
          <div
            className="st-paper"
            style={{
              position: "relative",
              width: "min(640px, 92%)",
              minHeight: 380,
              borderRadius: 12,
              padding: 24,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 16 }}>{desktop.snapshot.title || "未命名设计"}</strong>
              <span style={{ fontSize: 12, color: "#6c7084" }}>
                {board.width} × {board.height} · {board.layers.length} 图层
              </span>
            </div>
            <div
              data-testid="dev-layer-list"
              style={{ display: "flex", flexWrap: "wrap", gap: 10 }}
            >
              {board.layers.length === 0 ? (
                <span style={{ fontSize: 13, color: "#8b8fa3" }}>
                  空白画板，点击左侧“模拟画布编辑”添加组件以触发未保存状态。
                </span>
              ) : (
                board.layers.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 9,
                      border: "1px dashed #b9aaf8",
                      background: "#f8f6ff",
                      fontSize: 12.5,
                      color: "#3f386e",
                    }}
                  >
                    {item.name}
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>

      <UnsavedConfirmDialog
        open={confirm.open}
        title={desktop.snapshot.title}
        intent={confirm.intent}
        busy={confirm.busy}
        error={confirm.error}
        onSaveAndContinue={() => void adapter.confirmSaveAndContinue()}
        onDiscardAndContinue={adapter.confirmDiscardAndContinue}
        onCancel={adapter.cancelConfirm}
      />

      {(state.studioSettingsOpen || state.handoffOpen || state.projectsOpen) && (
        <div
          className="dt-portal dt-floating-banner"
          style={{
            top: "auto",
            bottom: 24,
            background: "#242535",
            color: "#ffffff",
          }}
          role="status"
          data-testid="dev-host-bridge-toast"
        >
          <span>{state.notice}</span>
          <button
            type="button"
            className="dt-btn dt-btn-sm dt-btn-ghost"
            onClick={adapter.closeAuxiliary}
          >
            关闭
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<DevPreviewApp />);
