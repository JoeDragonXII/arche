import type { DesktopProps } from "./contract";

// Minimal controls for building and exercising the native branch independently.
export function FileMenu({ state: s, actions: a }: DesktopProps) {
  return (
    <div className="st-file">
      <button onClick={a.showProjects}>
        {s.snapshot.title}
        {s.dirty ? " *" : ""}
      </button>
      <details style={{ position: "relative" }}>
        <summary>文件</summary>
        <div
          style={{
            position: "absolute",
            background: "white",
            width: 280,
            padding: 10,
            boxShadow: "0 6px 18px #0002",
          }}
          onClick={(e) =>
            e.currentTarget.closest("details")?.removeAttribute("open")
          }
        >
          <button onClick={a.newProject}>新建</button>
          <button onClick={a.open}>打开</button>
          <button onClick={a.save}>保存</button>
          <button onClick={a.saveAs}>另存为</button>
          <button onClick={a.openExample}>示例</button>
          <label>
            <input
              type="checkbox"
              checked={s.settings.autosave}
              onChange={(e) => a.setAutosave(e.target.checked)}
            />
            自动保存恢复副本
          </label>
          {s.recent.map((r) => (
            <div key={r.path}>
              <button title={r.path} onClick={() => a.openRecent(r.path)}>
                {r.title}
                {r.missing ? "（已移动）" : ""}
              </button>
              <button onClick={() => a.removeRecent(r.path)}>移除</button>
            </div>
          ))}
        </div>
      </details>
      {(s.error || s.recovery) && (
        <div
          role="alert"
          style={{
            position: "fixed",
            inset: "0",
            background: "#0004",
            display: "grid",
            placeItems: "center",
            zIndex: 100,
          }}
        >
          <div style={{ background: "white", padding: 24, borderRadius: 12 }}>
            {s.error ? (
              <>
                {s.error}
                <button onClick={a.dismissError}>关闭</button>
              </>
            ) : (
              <>
                上次未保存的项目 · {s.recovery?.title}
                <button onClick={a.recover}>恢复</button>
                <button onClick={a.discardRecovery}>放弃</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
