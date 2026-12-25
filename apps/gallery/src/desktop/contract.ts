import type { DesignDocument } from "../studio/document";

export type DesktopState = {
  /** Current live canvas, read only. */
  snapshot: DesignDocument;
  path: string | null;
  dirty: boolean;
  busy: boolean;
  recent: string[];
  recovery: { title: string; updated: number } | null;
  settings: { autosave: boolean };
  error: string | null;
};

// The controller handles cancellation, dirty prompts and errors (state.error).
export type DesktopActions = {
  newProject(): void;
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
