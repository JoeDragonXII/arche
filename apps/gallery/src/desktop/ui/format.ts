import type { DesktopState } from "../contract";

export type SaveStatusKind =
  | "error"
  | "saving"
  | "busy"
  | "dirty"
  | "saved"
  | "draft";

export type SaveStatusInfo = {
  kind: SaveStatusKind;
  label: string;
  detail: string;
};

export function basename(filePath: string): string {
  const normalized = filePath.replace(/[\\/]+$/, "");
  const parts = normalized.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

export function stripExtension(name: string): string {
  return name.replace(/\.(arche|json)$/i, "");
}

export function dirname(filePath: string): string {
  const normalized = filePath.replace(/[\\/]+$/, "");
  const sep = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
  if (sep <= 0) return "";
  return normalized.slice(0, sep);
}

export function compactPath(filePath: string, maxLen = 46): string {
  if (filePath.length <= maxLen) return filePath;
  const sep = filePath.includes("\\") ? "\\" : "/";
  const parts = filePath.split(/[\\/]/).filter(Boolean);
  if (parts.length <= 2) {
    return "…" + filePath.slice(-(maxLen - 1));
  }
  const head = parts[0];
  const tail = parts.slice(-2).join(sep);
  const combined = `${head}${sep}…${sep}${tail}`;
  if (combined.length <= maxLen) return combined;
  return "…" + sep + parts[parts.length - 1].slice(-(maxLen - 2));
}

export function formatTime(updated: number, now = Date.now()): string {
  if (!Number.isFinite(updated) || updated <= 0) return "时间未知";
  const diff = Math.max(0, now - updated);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return "刚刚";
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;

  const date = new Date(updated);
  const current = new Date(now);
  const timeText = date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  if (date.toDateString() === current.toDateString()) {
    return `今天 ${timeText}`;
  }
  const yesterday = new Date(now - day);
  if (date.toDateString() === yesterday.toDateString()) {
    return `昨天 ${timeText}`;
  }
  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatFullTime(updated: number): string {
  if (!Number.isFinite(updated) || updated <= 0) return "时间未知";
  return new Date(updated).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function documentTitle(state: DesktopState): string {
  const raw = state.snapshot.title?.trim();
  if (raw) return raw;
  if (state.path) return stripExtension(basename(state.path));
  return "未命名设计";
}

export function documentSummary(state: DesktopState) {
  const pages = state.snapshot.pages.length;
  const layers = state.snapshot.pages.reduce(
    (sum, page) => sum + page.board.layers.length,
    0,
  );
  const active =
    state.snapshot.pages.find((p) => p.id === state.snapshot.activePageId) ??
    state.snapshot.pages[0];
  const boardSize = active
    ? `${active.board.width} × ${active.board.height}`
    : "1440 × 900";
  return { pages, layers, boardSize };
}

export function saveStatusInfo(state: DesktopState): SaveStatusInfo {
  if (state.error && state.saveError) {
    return {
      kind: "error",
      label: "保存失败",
      detail: state.error,
    };
  }
  if (state.saving) {
    return {
      kind: "saving",
      label: "保存中",
      detail: state.path ? `正在写入 ${basename(state.path)}` : "正在保存设计文件",
    };
  }
  if (state.busy) {
    return {
      kind: "busy",
      label: "处理中",
      detail: "正在执行文件操作，请稍候",
    };
  }
  if (state.dirty) {
    return {
      kind: "dirty",
      label: "未保存",
      detail: state.path
        ? `有未保存修改 · ${state.path}`
        : "尚未保存到本地文件（按 Ctrl+S 保存）",
    };
  }
  if (state.path) {
    return {
      kind: "saved",
      label: "已保存",
      detail: `已同步至 ${state.path}`,
    };
  }
  return {
    kind: "draft",
    label: "未存盘",
    detail: "当前为新建草稿，按 Ctrl+S 保存为本地文件",
  };
}
