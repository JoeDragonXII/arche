import { useEffect, useRef } from "react";
import {
  FileJson,
  HardDrive,
  Info,
  Keyboard,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { DesktopActions, DesktopState } from "../contract";
import { ArcheAppIcon } from "./BrandIcon";
import type { DesktopModalKind } from "./FileMenu";
import { documentSummary, documentTitle, saveStatusInfo } from "./format";

type ModalShellProps = {
  open: boolean;
  titleId: string;
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  narrow?: boolean;
};

function ModalShell({
  open,
  titleId,
  title,
  icon,
  onClose,
  children,
  narrow,
}: ModalShellProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className={narrow ? "dt-portal dt-dialog dt-dialog-narrow" : "dt-portal dt-dialog"}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dt-dialog-surface">
        <div className="dt-dialog-head">
          <div className="dt-dialog-title">
            <span className="dt-dialog-badge" aria-hidden="true">
              {icon}
            </span>
            <h2 id={titleId}>{title}</h2>
          </div>
          <button
            type="button"
            className="dt-icon-btn"
            aria-label="关闭"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>
        <div className="dt-dialog-body">{children}</div>
      </div>
    </dialog>
  );
}

const desktopKeys: readonly [string, string][] = [
  ["新建空白项目", "Ctrl + N"],
  ["打开本地设计文件", "Ctrl + O"],
  ["保存当前设计", "Ctrl + S"],
  ["另存为新文件", "Ctrl + Shift + S"],
  ["打开设置", "Ctrl + ,"],
];

const studioKeys: readonly [string, string][] = [
  ["选择 / 多选 / 容器 / 文字 / 按钮 / 平移", "V / M / F / T / B / H"],
  ["撤销 / 重做", "Ctrl + Z / Y"],
  ["编组 / 解除编组", "Ctrl + G / Shift + G"],
  ["复制 / 粘贴 / 副本", "Ctrl + C / V / D"],
  ["方向微调 / 10px 步进", "方向键 / Shift"],
  ["交互预览 / 退出", "Ctrl + Enter / Esc"],
];

export function DesktopModals({
  active,
  state,
  actions,
  onClose,
  onSwitch,
}: {
  active: DesktopModalKind;
  state: DesktopState;
  actions: DesktopActions;
  onClose: () => void;
  onSwitch: (kind: Exclude<DesktopModalKind, null>) => void;
}) {
  const title = documentTitle(state);
  const summary = documentSummary(state);
  const status = saveStatusInfo(state);

  return (
    <>
      <ModalShell
        open={active === "settings"}
        titleId="dt-settings-title"
        title="桌面设置"
        icon={<Settings size={17} />}
        onClose={onClose}
        narrow
      >
        <section className="dt-set-block">
          <h3>文档保护与恢复</h3>
          <label className="dt-switch-row">
            <div>
              <strong>开启自动恢复草稿</strong>
              <small>
                编辑时自动写入本地恢复区，异常退出后下次启动可一键恢复；磁盘正式文件仍按保存生效。
              </small>
            </div>
            <input
              type="checkbox"
              aria-label="开启自动恢复草稿"
              checked={state.settings.autosave}
              disabled={state.busy || !!state.recovery}
              onChange={(e) => actions.setAutosave(e.target.checked)}
            />
          </label>
        </section>

        <section className="dt-set-block">
          <h3>当前工作文档</h3>
          <div className="dt-file-card">
            <div className="dt-file-card-row">
              <FileJson size={15} aria-hidden="true" />
              <strong>{title}</strong>
              <span className="dt-status-chip" data-kind={status.kind}>
                {status.label}
              </span>
            </div>
            <p className="dt-file-card-path" title={state.path ?? undefined}>
              <HardDrive size={13} aria-hidden="true" />
              <span>{state.path ?? "尚未保存到本地磁盘"}</span>
            </p>
            <div className="dt-file-card-stats">
              <span>{summary.pages} 页</span>
              <span>{summary.layers} 图层</span>
              <span>当前画板 {summary.boardSize}</span>
            </div>
          </div>
        </section>

        <section className="dt-set-block">
          <h3>画布与工作台偏好</h3>
          <p className="dt-muted-note">
            界面主题、默认简笔/精修视图、背景点阵网格、吸附与画板预设位于工作台设置面板中。
          </p>
          <div className="dt-set-actions">
            <button
              type="button"
              className="dt-btn dt-btn-primary"
              onClick={() => {
                onClose();
                actions.showSettings();
              }}
            >
              <SlidersHorizontal size={14} />
              <span>打开工作台设置</span>
            </button>
            <button
              type="button"
              className="dt-btn dt-btn-ghost"
              onClick={() => onSwitch("about")}
            >
              <Info size={14} />
              <span>关于 Archē</span>
            </button>
          </div>
        </section>
      </ModalShell>

      <ModalShell
        open={active === "about"}
        titleId="dt-about-title"
        title="关于 太初 · Archē"
        icon={<Info size={17} />}
        onClose={onClose}
        narrow
      >
        <div className="dt-about-hero">
          <ArcheAppIcon size={60} />
          <div>
            <h3>太初 · Archē</h3>
            <p className="dt-about-ver">
              桌面离线版 · v{state.version || "0.1.0"} · Windows x64
            </p>
            <p className="dt-about-desc">
              一两分钟搭好页面布局，保留完整组件关系与标注，离线保存并直接交付 AI 实现。
            </p>
          </div>
        </div>

        <div className="dt-about-list">
          <div>
            <span>隐私与存储</span>
            <strong>
              <ShieldCheck size={14} aria-hidden="true" />
              100% 本地离线运行，不上传画布与设计文件
            </strong>
          </div>
          <div>
            <span>支持格式</span>
            <strong>Archē 设计文件 (.arche / .json)、AI 任务包 (.zip)、离线 HTML</strong>
          </div>
          <div>
            <span>开源许可</span>
            <strong>MIT License</strong>
          </div>
        </div>

        <div className="dt-about-foot">
          <button
            type="button"
            className="dt-btn dt-btn-ghost"
            onClick={() => onSwitch("shortcuts")}
          >
            <Keyboard size={14} />
            <span>查看快捷键</span>
          </button>
          <button
            type="button"
            className="dt-btn dt-btn-primary"
            onClick={onClose}
          >
            确定
          </button>
        </div>
      </ModalShell>

      <ModalShell
        open={active === "shortcuts"}
        titleId="dt-shortcuts-title"
        title="快捷键一览"
        icon={<Keyboard size={17} />}
        onClose={onClose}
      >
        <div className="dt-keys-grid">
          <section className="dt-keys-col">
            <h3>桌面文件操作</h3>
            {desktopKeys.map(([label, key]) => (
              <div key={label} className="dt-key-row">
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </section>
          <section className="dt-keys-col">
            <h3>画布与编辑</h3>
            {studioKeys.map(([label, key]) => (
              <div key={label} className="dt-key-row">
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </section>
        </div>
      </ModalShell>
    </>
  );
}
