import { blank, example, layer, uid } from "../studio/catalog";
import { activeBoard, single, type DesignDocument } from "../studio/document";
import type { DesktopActions, DesktopState } from "./contract";
import type { UnsavedIntent } from "./ui/UnsavedConfirmDialog";

export type DevRecentEntry = DesktopState["recent"][number];

export type DevControllerState = {
  desktop: DesktopState;
  confirm: {
    open: boolean;
    intent: UnsavedIntent;
    pending: (() => void) | null;
    busy: boolean;
    error: string | null;
  };
  failNextSave: boolean;
  notice: string | null;
  studioSettingsOpen: boolean;
  handoffOpen: boolean;
  projectsOpen: boolean;
  closedCount: number;
};

type Listener = () => void;

function cloneDoc(doc: DesignDocument): DesignDocument {
  return JSON.parse(JSON.stringify(doc)) as DesignDocument;
}

function makeDoc(title: string, withExample = false): DesignDocument {
  const base = single(withExample ? example() : blank());
  return {
    ...base,
    title,
    pages: base.pages.map((p, i) =>
      i === 0 ? { ...p, board: { ...p.board, title } } : p,
    ),
  };
}

/**
 * Isolated in-memory adapter strictly for browser preview and UI regression tests.
 * Never imported by production studio or native desktop entrypoints.
 */
export class IsolatedDesktopAdapter {
  private files = new Map<string, { doc: DesignDocument; updated: number }>();
  private recoveryDoc: DesignDocument | null = null;
  private listeners = new Set<Listener>();
  private saveSeq = 1;
  private saveDelayMs = 90;
  private state: DevControllerState;

  constructor(initialScenario = "welcome") {
    const now = Date.now();
    const docA = makeDoc("营销落地页 v2", true);
    const docB = makeDoc("移动端下单流程", false);
    const pathA = "D:\\Designs\\Arche\\landing-v2.arche";
    const pathB = "D:\\Designs\\Arche\\checkout-mobile.arche";
    const pathMissing = "D:\\Archive\\old-dashboard-draft.arche";

    this.files.set(pathA, { doc: docA, updated: now - 12 * 60_000 });
    this.files.set(pathB, { doc: docB, updated: now - 3 * 3600_000 });

    const initialRecent: DevRecentEntry[] =
      initialScenario === "empty"
        ? []
        : [
            {
              path: pathA,
              title: docA.title,
              updated: now - 12 * 60_000,
              missing: false,
            },
            {
              path: pathB,
              title: docB.title,
              updated: now - 3 * 3600_000,
              missing: false,
            },
            {
              path: pathMissing,
              title: "旧版数据看板（已移动）",
              updated: now - 26 * 3600_000,
              missing: true,
            },
          ];

    this.recoveryDoc = makeDoc("登录页改版草稿（异常恢复）", true);
    const hasRecovery = initialScenario === "recovery" || initialScenario === "welcome";

    this.state = {
      desktop: {
        snapshot: makeDoc("未命名设计", false),
        path: null,
        dirty: false,
        busy: false,
        booting: initialScenario === "splash",
        welcome: initialScenario !== "editor",
        saving: false,
        version: "0.1.0",
        draggingFile: false,
        recent: initialRecent,
        recovery: hasRecovery
          ? { title: this.recoveryDoc.title, updated: now - 4 * 60_000 }
          : null,
        settings: { autosave: true },
        error: null,
      },
      confirm: {
        open: false,
        intent: "close",
        pending: null,
        busy: false,
        error: null,
      },
      failNextSave: false,
      notice: null,
      studioSettingsOpen: false,
      handoffOpen: false,
      projectsOpen: false,
      closedCount: 0,
    };
  }

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = () => this.state;

  private emit(patch: Partial<DevControllerState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  private emitDesktop(patch: Partial<DesktopState>) {
    this.emit({ desktop: { ...this.state.desktop, ...patch } });
  }

  private guardDirty(intent: UnsavedIntent, next: () => void) {
    if (!this.state.desktop.dirty) {
      next();
      return;
    }
    this.emit({
      confirm: {
        open: true,
        intent,
        pending: next,
        busy: false,
        error: null,
      },
    });
  }

  private upsertRecent(path: string, title: string, updated: number) {
    const rest = this.state.desktop.recent.filter((r) => r.path !== path);
    return [{ path, title, updated, missing: false }, ...rest];
  }

  private performSave(forceNewPath: boolean): Promise<boolean> {
    if (this.state.desktop.busy || this.state.desktop.saving) {
      return Promise.resolve(false);
    }
    this.emitDesktop({ saving: true, busy: true, error: null });
    return new Promise((resolve) => {
      window.setTimeout(() => {
        if (this.state.failNextSave) {
          this.emit({
            failNextSave: false,
            desktop: {
              ...this.state.desktop,
              saving: false,
              busy: false,
              error: "目标目录只读或权限不足，未能写入磁盘（原画布保留在内存中）。",
            saveError: true,
            },
          });
          resolve(false);
          return;
        }
        const doc = cloneDoc(this.state.desktop.snapshot);
        const safeName = (doc.title || "untitled").replace(/[\\/:*?"<>|\s]+/g, "-");
        const targetPath =
          !forceNewPath && this.state.desktop.path
            ? this.state.desktop.path
            : `D:\\Designs\\Arche\\${safeName}-${this.saveSeq++}.arche`;
        const updated = Date.now();
        this.files.set(targetPath, { doc, updated });
        this.emitDesktop({
          path: targetPath,
          dirty: false,
          saving: false,
          busy: false,
          error: null,
          recent: this.upsertRecent(targetPath, doc.title, updated),
        });
        resolve(true);
      }, this.saveDelayMs);
    });
  }

  // Simulated editor mutation for browser preview & Playwright tests
  editCanvas(label = "新增按钮组件", nextTitle?: string) {
    const current = cloneDoc(this.state.desktop.snapshot);
    if (nextTitle !== undefined) {
      current.title = nextTitle;
    }
    const board = activeBoard(current);
    board.layers.push(
      layer("button", {
        id: uid(),
        name: label,
        x: 64 + (board.layers.length % 4) * 32,
        y: 64 + board.layers.length * 28,
        w: 168,
        h: 44,
        text: label,
      }),
    );
    this.emitDesktop({
      snapshot: current,
      dirty: true,
      welcome: false,
      booting: false,
    });
  }

  renameTitle(title: string) {
    const current = cloneDoc(this.state.desktop.snapshot);
    current.title = title;
    this.emitDesktop({ snapshot: current, dirty: true });
  }

  setScenario(patch: Partial<DesktopState> & { failNextSave?: boolean; saveDelayMs?: number }) {
    const { failNextSave, saveDelayMs, ...desktopPatch } = patch;
    if (typeof saveDelayMs === "number") this.saveDelayMs = saveDelayMs;
    this.emit({
      ...(failNextSave !== undefined ? { failNextSave } : {}),
      desktop: { ...this.state.desktop, ...desktopPatch },
    });
  }

  confirmSaveAndContinue = async () => {
    const pending = this.state.confirm.pending;
    this.emit({ confirm: { ...this.state.confirm, busy: true, error: null } });
    const ok = await this.performSave(false);
    if (!ok) {
      this.emit({
        confirm: {
          ...this.state.confirm,
          busy: false,
          error: this.state.desktop.error ?? "保存失败，已中止当前操作。",
        },
      });
      return;
    }
    this.emit({
      confirm: { open: false, intent: "close", pending: null, busy: false, error: null },
    });
    pending?.();
  };

  confirmDiscardAndContinue = () => {
    const pending = this.state.confirm.pending;
    this.emit({
      desktop: { ...this.state.desktop, dirty: false },
      confirm: { open: false, intent: "close", pending: null, busy: false, error: null },
    });
    pending?.();
  };

  cancelConfirm = () => {
    this.emit({
      confirm: { open: false, intent: "close", pending: null, busy: false, error: null },
    });
  };

  closeAuxiliary = () => {
    this.emit({
      studioSettingsOpen: false,
      handoffOpen: false,
      projectsOpen: false,
    });
  };

  actions: DesktopActions = {
    newProject: () => {
      this.guardDirty("new", () => {
        this.emitDesktop({
          snapshot: makeDoc("未命名设计", false),
          path: null,
          dirty: false,
          welcome: false,
          error: null,
        });
      });
    },
    openExample: () => {
      this.guardDirty("new", () => {
        this.emitDesktop({
          snapshot: makeDoc("双卡片示例", true),
          path: null,
          dirty: false,
          welcome: false,
          error: null,
        });
      });
    },
    showWelcome: () => {
      this.guardDirty("welcome", () => {
        this.emitDesktop({ welcome: true, error: null });
      });
    },
    showHandoff: () => {
      this.emit({ handoffOpen: true, notice: "已打开导出与 AI 交付面板" });
    },
    removeRecent: (path: string) => {
      this.emitDesktop({
        recent: this.state.desktop.recent.filter((r) => r.path !== path),
      });
    },
    open: () => {
      this.guardDirty("open", () => {
        const firstValid = this.state.desktop.recent.find((r) => !r.missing);
        if (firstValid) {
          this.actions.openRecent(firstValid.path);
        } else {
          this.emitDesktop({ error: "浏览器预览模式未连接原生文件选择器。" });
        }
      });
    },
    openRecent: (path: string) => {
      this.guardDirty("open", () => {
        const stored = this.files.get(path);
        if (!stored) {
          this.emitDesktop({
            error: `找不到文件：${path}`,
            recent: this.state.desktop.recent.map((r) =>
              r.path === path ? { ...r, missing: true } : r,
            ),
          });
          return;
        }
        const updated = Date.now();
        this.emitDesktop({
          snapshot: cloneDoc(stored.doc),
          path,
          dirty: false,
          welcome: false,
          error: null,
          recent: this.upsertRecent(path, stored.doc.title, updated),
        });
      });
    },
    save: () => {
      void this.performSave(false);
    },
    saveAs: () => {
      void this.performSave(true);
    },
    recover: () => {
      if (!this.recoveryDoc) return;
      const doc = cloneDoc(this.recoveryDoc);
      this.recoveryDoc = null;
      this.emitDesktop({
        snapshot: doc,
        path: null,
        dirty: true,
        welcome: false,
        recovery: null,
        error: null,
      });
    },
    discardRecovery: () => {
      this.recoveryDoc = null;
      this.emitDesktop({ recovery: null });
    },
    setAutosave: (enabled: boolean) => {
      this.emitDesktop({ settings: { autosave: enabled } });
    },
    showSettings: () => {
      this.emit({ studioSettingsOpen: true, notice: "已打开工作台设置" });
    },
    showProjects: () => {
      this.emit({ projectsOpen: true, notice: "已打开草稿、模板与 JSON 导入" });
    },
    dismissError: () => {
      this.emitDesktop({ error: null });
    },
    close: () => {
      this.guardDirty("close", () => {
        this.emit({
          closedCount: this.state.closedCount + 1,
          notice: "已触发安全关闭窗口",
        });
      });
    },
  };
}
