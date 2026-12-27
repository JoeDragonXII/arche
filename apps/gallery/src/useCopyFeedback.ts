import { useLayoutEffect, useState } from "react";

// Only the last action can describe the clipboard, even across different buttons.
type Attempt = { show: (message: string) => void; timer?: number };
let latest: Attempt | undefined;

function clearFeedback(hide = true) {
  if (!latest) return;
  window.clearTimeout(latest.timer);
  if (hide) latest.show("");
  latest = undefined;
}

export function useCopyFeedback(contentKey: string, duration = 1700) {
  const [feedback, show] = useState("");
  useLayoutEffect(() => {
    show("");
    return () => {
      if (latest?.show === show) clearFeedback(false);
    };
  }, [contentKey]);

  async function copy(text: string, failure = "请手动复制", onFailure?: () => void) {
    clearFeedback();
    const attempt: Attempt = { show };
    latest = attempt;
    let success = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      success = false;
    }
    if (latest !== attempt) return;
    show(success ? "已复制" : failure);
    if (duration) {
      attempt.timer = window.setTimeout(() => {
        if (latest === attempt) clearFeedback();
      }, duration);
    }
    if (!success) onFailure?.();
  }
  return { feedback, copy };
}
