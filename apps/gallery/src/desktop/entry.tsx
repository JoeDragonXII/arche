import { useEffect, useLayoutEffect, useReducer, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { blank, example } from "../studio/catalog";
import { single, type DesignDocument } from "../studio/document";
import type { Editor } from "../studio/editor";
import { boardPresets } from "../studio/settings";
import { importDesign } from "../studio/storage";
import type { DesktopState, DesktopActions } from "./contract";
import DesktopUI from "./DesktopUI";
import { checkSize, decodeProject, encodeProject } from "./project";

const pref = "arche.desktop.autosave";
const recovery = (action: string, data?: string) =>
  invoke<string | null>("recovery", { action, data });
const win = getCurrentWindow();
const changed = "画布已变化，请重试";
type Candidate = { path: string; data: string };
type Backup = Awaited<ReturnType<typeof decodeProject>>;

class Session {
  ed: Editor;
  render: () => void;
  baseline: DesignDocument | null;
  backup: Backup | null = null;
  state: Omit<DesktopState, "snapshot" | "dirty"> = {
    path: null,
    recent: [],
    error: null,
    welcome: true,
    booting: true,
    busy: false,
    saving: false,
    recovery: null,
    draggingFile: false,
    version: "0.1.0",
    settings: { autosave: true },
  };
  pendingLaunch = true;
  private writes = Promise.resolve();
  private recentQueue = Promise.resolve();
  private generation = 0;
  private preserveRecovery = false;

  constructor(ed: Editor, render: () => void) {
    this.ed = ed;
    this.render = render;
    this.baseline = ed.design;
    try {
      this.state.settings.autosave = localStorage.getItem(pref) !== "false";
    } catch {}
  }
  get doc() {
    return this.ed.current.current.design;
  }
  dirty(doc: DesignDocument) {
    if (doc === this.baseline) return false;
    if (!this.baseline || doc.pages !== this.baseline.pages) {
      // Undo can recreate the outer object while restoring previous boards.
      if (
        !this.baseline ||
        doc.pages.length !== this.baseline.pages.length ||
        doc.pages.some((p, i) => p.board !== this.baseline!.pages[i].board)
      )
        return true;
    }
    return JSON.stringify(doc) !== JSON.stringify(this.baseline);
  }
  update(patch: Partial<typeof this.state>) {
    Object.assign(this.state, patch);
    this.render();
  }
  error = (e: unknown) =>
    this.update({
      error: e instanceof Error ? e.message : String(e),
      saveError: false,
    });
  async recents(title?: string, remove?: string) {
    try {
      this.update({
        recent: await invoke<DesktopState["recent"]>("recent", {
          title,
          remove,
        }),
      });
    } catch (e) {
      this.error(e);
    }
  }
  async boot() {
    await this.recents();
    try {
      const data = await recovery("read");
      if (data !== null) {
        this.backup = await decodeProject(data);
        this.update({
          recovery: {
            title: this.backup.snapshot.title,
            updated: this.backup.updated,
          },
        });
      }
    } catch (e) {
      try {
        await recovery("archive");
        this.error("恢复文件异常，已保留原件。" + String(e));
      } catch (err) {
        // Never clear or replace an unreadable snapshot we could not archive.
        this.preserveRecovery = true;
        this.error(err);
        this.state.settings.autosave = false;
      }
    }
    if (!this.backup) {
      try {
        await this.open(undefined, true);
      } catch (e) {
        this.error(e);
      }
    }
    this.update({ booting: false });
    this.launch();
  }
  launch() {
    if (
      !this.pendingLaunch ||
      this.state.booting ||
      this.state.busy ||
      this.backup ||
      this.ed.dragging
    )
      return;
    this.pendingLaunch = false;
    void this.run(() => this.open(undefined, true), true);
  }
  async run(
    task: () => Promise<unknown>,
    keepError = false,
    allowRecovery = false,
  ) {
    if (this.state.busy || this.state.booting || this.ed.dragging) return;
    if (this.backup && !allowRecovery) return;
    this.update({
      busy: true,
      ...(!keepError && { error: null, saveError: false }),
    });
    try {
      await task();
    } catch (e) {
      this.error(e);
    } finally {
      this.update({ busy: false });
      this.launch();
    }
  }
  // An obsolete async encoding must never overwrite a later save or discard.
  schedule(doc: DesignDocument) {
    const id = ++this.generation;
    if (
      this.state.booting ||
      this.backup ||
      this.ed.dragging ||
      !this.state.settings.autosave
    )
      return;
    const timer = setTimeout(() => {
      this.writes = this.writes
        .then(async () => {
          if (id !== this.generation) return;
          if (!this.dirty(doc)) {
            await recovery("clear");
            return;
          }
          const data = await encodeProject(doc);
          if (id === this.generation && doc === this.doc)
            await recovery("write", data);
        })
        .catch(this.error);
    }, 500);
    return () => {
      clearTimeout(timer);
      this.generation++;
    };
  }
  async clear() {
    this.generation++;
    await this.writes;
    if (this.preserveRecovery) return;
    await recovery("clear");
  }
  async save(as = false) {
    const snapshot = this.doc;
    let saved = false;
    this.update({ saving: true });
    try {
      const data = await encodeProject(snapshot);
      const path = await invoke<string | null>("save_project", {
        data,
        title: snapshot.title,
        path: as ? null : this.state.path,
      });
      if (!path) return false;
      saved = true;
      this.baseline = snapshot;
      this.update({ path });
      if (this.doc === snapshot) await this.clear();
      await this.recents(snapshot.title);
      return this.doc === snapshot;
    } catch (e) {
      this.update({
        error: e instanceof Error ? e.message : String(e),
        saveError: !saved,
      });
      return false;
    } finally {
      this.update({ saving: false });
    }
  }
  async canLeave() {
    const before = this.doc;
    if (this.dirty(before)) {
      const decision = await invoke<string>("confirm_changes");
      if (decision === "cancel") return false;
      if (decision === "save" && !(await this.save())) return false;
    }
    if (before !== this.doc) throw Error(changed);
    return true;
  }
  async switchTo(
    snapshot: DesignDocument,
    path: string | null,
    dirty = false,
    welcome = false,
  ) {
    if (!(await this.canLeave())) return false;
    const previous = this.doc;
    if (path) await invoke("accept_project");
    if (this.doc !== previous) throw Error(changed);
    const next = this.ed.activate(snapshot);
    this.baseline = dirty ? null : next;
    this.update({ path, welcome });
    await this.clear();
    if (path) await this.recents(snapshot.title);
    return true;
  }
  async open(recentPath?: string, launch = false) {
    const file = await invoke<Candidate | null>("open_project", {
      recentPath,
      launch,
    });
    if (!file) return;
    if (launch) this.pendingLaunch = true;
    const { snapshot } = await decodeProject(file.data);
    await this.switchTo(snapshot, file.path);
  }
  async drop(file: File) {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".arche") && !lower.endsWith(".json"))
      throw Error("请拖入 .arche 或 .json 文件");
    checkSize(file.size);
    const snapshot = lower.endsWith(".json")
      ? await importDesign(file)
      : (await decodeProject(await file.text())).snapshot;
    if (await this.switchTo(snapshot, null, true))
      this.ed.message("已打开副本，请另存为");
  }
  blank() {
    const preset = boardPresets[this.ed.prefs.boardPreset];
    return single({ ...blank(), width: preset.width, height: preset.height });
  }
  actions: DesktopActions = {
    newProject: () => void this.run(() => this.switchTo(this.blank(), null)),
    openExample: () =>
      void this.run(() => this.switchTo(single(example()), null, true)),
    showWelcome: () =>
      void this.run(() => this.switchTo(this.blank(), null, false, true)),
    open: () => void this.run(() => this.open()),
    openRecent: (path) => void this.run(() => this.open(path)),
    removeRecent: (path) => {
      this.recentQueue = this.recentQueue.then(() =>
        this.recents(undefined, path),
      );
    },
    save: () => void this.run(() => this.save()),
    saveAs: () => void this.run(() => this.save(true)),
    recover: () =>
      void this.run(
        async () => {
          if (!this.backup) return;
          this.ed.activate(this.backup.snapshot);
          this.baseline = null;
          this.backup = null;
          this.update({ path: null, recovery: null, welcome: false });
        },
        false,
        true,
      ),
    discardRecovery: () =>
      void this.run(
        async () => {
          await this.clear();
          this.backup = null;
          this.update({ recovery: null });
        },
        false,
        true,
      ),
    setAutosave: (autosave) =>
      void this.run(async () => {
        if (this.preserveRecovery)
          throw Error("请先备份并移走异常恢复文件，再重新启动");
        localStorage.setItem(pref, String(autosave));
        this.update({ settings: { autosave } });
        if (!autosave && !this.backup) await this.clear();
      }),
    showSettings: () => this.ed.show("settings"),
    showProjects: () => {
      if (this.state.busy || this.backup) return;
      this.update({ welcome: false });
      this.ed.show("project");
    },
    showHandoff: () => this.ed.show("handoff"),
    dismissError: () => this.update({ error: null }),
    close: () =>
      void this.run(
        async () => {
          if (!(await this.canLeave())) return;
          if (!this.backup) await this.clear();
          await win.destroy();
        },
        false,
        true,
      ),
  };
}

export default function DesktopEntry({ ed }: { ed: Editor }) {
  const [, render] = useReducer((n) => n + 1, 0);
  const ref = useRef<Session | null>(null);
  const session = (ref.current ??= new Session(ed, render));
  const { actions, state } = session;
  const dirty = session.dirty(ed.design);
  useLayoutEffect(() => {
    // Welcome and splash are portals. Keep Tab and clicks off the covered canvas.
    const root = document.getElementById("root")!;
    root.inert = state.welcome || state.booting || state.busy;
    return () => {
      root.inert = false;
    };
  }, [state.welcome, state.booting, state.busy]);
  useLayoutEffect(() => {
    session.ed = ed;
    ed.projectGate.current = (doc) =>
      void session.run(() => session.switchTo(doc, null, true));
    return () => {
      ed.projectGate.current = null;
    };
  });
  useEffect(() => {
    void win
      .setTitle(
        state.welcome
          ? "太初 · Archē"
          : (dirty ? "* " : "") +
              (state.path?.split(/[\\/]/).pop() || ed.design.title) +
              " · 太初 · Archē",
      )
      .catch(session.error);
  }, [dirty, ed.design.title, state.path, state.welcome]);
  useEffect(
    () => session.schedule(ed.design),
    [
      ed.design,
      ed.dragging,
      state.settings.autosave,
      state.booting,
      state.recovery,
    ],
  );
  useEffect(() => {
    const events = Promise.all([
      win.onCloseRequested((e) => {
        e.preventDefault();
        actions.close();
      }),
      listen("arche-open", () => {
        session.pendingLaunch = true;
        session.launch();
      }),
    ]);
    void events
      .then(() => session.boot())
      .catch((e) => {
        session.error(e);
        session.update({ booting: false });
      });
    function key(e: KeyboardEvent) {
      if (e.isComposing) return;
      if (
        e.key === "F5" ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r")
      ) {
        e.preventDefault();
        return;
      }
      if (state.busy || state.booting || state.recovery) {
        if (
          (e.ctrlKey || e.metaKey) &&
          ["n", "o", "s"].includes(e.key.toLowerCase())
        )
          e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === "s" || k === "n" || k === "o") {
          e.preventDefault();
          e.stopPropagation();
          const modalOpen =
            !!session.ed.dialog || !!document.querySelector("dialog[open]");
          if (modalOpen) return;
          if (k === "s") {
            if (!state.welcome) (e.shiftKey ? actions.saveAs : actions.save)();
          } else if (k === "n") {
            actions.newProject();
          } else {
            actions.open();
          }
          return;
        }
      }
      if (state.welcome) e.stopPropagation();
    }
    function drag(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      if (
        state.recovery ||
        session.ed.dialog ||
        document.querySelector("dialog[open]")
      ) {
        blur();
        return;
      }
      if (e.type === "dragleave" && e.relatedTarget) return;
      const entering = e.type === "dragover";
      if (state.draggingFile !== entering)
        session.update({ draggingFile: entering });
      if (e.type === "drop" && !state.recovery) {
        const file = e.dataTransfer.files[0];
        if (file) void session.run(() => session.drop(file));
      }
    }
    function blur() {
      if (state.draggingFile) session.update({ draggingFile: false });
    }
    window.addEventListener("keydown", key, true);
    window.addEventListener("blur", blur);
    for (const event of ["dragover", "drop", "dragleave"] as const)
      window.addEventListener(event, drag, true);
    return () => {
      void events.then((all) => all.forEach((off) => off()));
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("blur", blur);
      for (const event of ["dragover", "drop", "dragleave"] as const)
        window.removeEventListener(event, drag, true);
    };
  }, []);
  useEffect(() => {
    if (!ed.dragging) session.launch();
  }, [ed.dragging]);
  return (
    <DesktopUI
      state={{ ...state, snapshot: ed.design, dirty }}
      actions={actions}
    />
  );
}
