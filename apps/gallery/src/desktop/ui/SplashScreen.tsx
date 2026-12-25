import { ArcheAppIcon } from "./BrandIcon";

export function SplashScreen({ version }: { version: string }) {
  return (
    <div
      className="dt-portal dt-splash"
      role="status"
      aria-live="polite"
      aria-label="正在启动太初 · Archē"
    >
      <div className="dt-splash-card">
        <div className="dt-splash-mark">
          <ArcheAppIcon size={68} />
        </div>
        <div className="dt-splash-brand">
          <strong>太初 · Archē</strong>
          <span>v{version || "0.1.0"}</span>
        </div>
        <p className="dt-splash-sub">正在准备工作台与本地工作区…</p>
        <div className="dt-splash-track" aria-hidden="true">
          <span className="dt-splash-bar" />
        </div>
      </div>
    </div>
  );
}
