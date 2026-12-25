import { useEffect, useRef } from "react";
import { AlertTriangle, Save, Trash2, X } from "lucide-react";

export type UnsavedIntent = "close" | "new" | "open" | "welcome";

export type UnsavedConfirmProps = {
  open: boolean;
  title: string;
  intent: UnsavedIntent;
  busy?: boolean;
  error?: string | null;
  onSaveAndContinue(): void;
  onDiscardAndContinue(): void;
  onCancel(): void;
};

const intentCopy: Record<UnsavedIntent, { heading: string; discard: string }> = {
  close: { heading: "关闭前保存更改？", discard: "不保存并关闭" },
  new: { heading: "新建项目前保存更改？", discard: "不保存并新建" },
  open: { heading: "打开其他文件前保存更改？", discard: "不保存并打开" },
  welcome: { heading: "返回欢迎首页前保存更改？", discard: "不保存并返回" },
};

/**
 * Reusable 3-option unsaved changes confirmation dialog.
 * In the native Windows shell, Codex's host handles close/switch confirmation natively;
 * this component is provided for browser preview, UI regression tests, and optional DOM fallback.
 */
export function UnsavedConfirmDialog({
  open,
  title,
  intent,
  busy = false,
  error = null,
  onSaveAndContinue,
  onDiscardAndContinue,
  onCancel,
}: UnsavedConfirmProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  if (!open) return null;
  const copy = intentCopy[intent];

  return (
    <dialog
      ref={ref}
      className="dt-portal dt-dialog dt-confirm-dialog"
      role="alertdialog"
      aria-labelledby="dt-confirm-title"
      aria-describedby="dt-confirm-desc"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) onCancel();
      }}
    >
      <div className="dt-dialog-surface">
        <div className="dt-dialog-head">
          <div className="dt-dialog-title">
            <span className="dt-dialog-badge dt-badge-warn" aria-hidden="true">
              <AlertTriangle size={18} />
            </span>
            <h2 id="dt-confirm-title">{copy.heading}</h2>
          </div>
          <button
            type="button"
            className="dt-icon-btn"
            aria-label="关闭"
            disabled={busy}
            onClick={onCancel}
          >
            <X size={16} />
          </button>
        </div>

        <p id="dt-confirm-desc" className="dt-confirm-desc">
          「<strong>{title || "未命名设计"}</strong>」有尚未保存到磁盘的修改。如果不保存，这些修改将会丢失。
        </p>

        {error && (
          <div className="dt-inline-alert" role="alert">
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="dt-confirm-actions">
          <button
            type="button"
            className="dt-btn dt-btn-danger-subtle"
            disabled={busy}
            onClick={onDiscardAndContinue}
          >
            <Trash2 size={15} />
            <span>{copy.discard}</span>
          </button>
          <div className="dt-confirm-right">
            <button
              type="button"
              className="dt-btn dt-btn-ghost"
              disabled={busy}
              onClick={onCancel}
            >
              取消
            </button>
            <button
              type="button"
              className="dt-btn dt-btn-primary"
              disabled={busy}
              onClick={onSaveAndContinue}
            >
              <Save size={15} />
              <span>{busy ? "保存中…" : "保存并继续"}</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
