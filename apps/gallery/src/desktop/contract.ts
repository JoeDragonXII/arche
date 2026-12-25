import type { DesignDocument } from "../studio/document";

export type DesktopState = {
  /** Current live canvas, read only. */
  snapshot: DesignDocument;
  path: string | null;
  dirty: boolean;
  busy: boolean;
  booting: boolean;
  welcome: boolean;
  saving: boolean;
  version: string;
  draggingFile: boolean;
  recent: { path: string; title: string; updated: number; missing: boolean }[];
  recovery: { title: string; updated: number } | null;
  settings: { autosave: boolean };
  error: string | null;
  saveError?: boolean;
};

// The controller handles cancellation, dirty prompts and errors (state.error).
export type DesktopActions = {
  newProject(): void;
  openExample(): void;
  showWelcome(): void;
  showHandoff(): void;
  removeRecent(path: string): void;
  open(): void;
  openRecent(path: string): void;
  save(): void;
  saveAs(): void;
  recover(): void;
  discardRecovery(): void;
  setAutosave(enabled: boolean): void;
  showSettings(): void;
  showProjects(): void;
  dismissError(): void;
  close(): void;
};

export type DesktopProps = {
  state: DesktopState;
  actions: DesktopActions;
};
