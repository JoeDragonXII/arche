export type Theme = "default" | "lumina" | "dashboard" | "nebula";
export type Base = {
  theme?: Theme;
  mode?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
};
export type SegmentProps<T> = Base & {
  label: string;
  options: readonly { label: T; value: string; disabled?: boolean }[];
  value: string;
  onChange?: (value: string) => void;
  variant?: "pill" | "compact";
};
export type BadgeProps = Base & {
  state: "neutral" | "loading" | "live" | "stale" | "error";
  label?: string;
};
export type BeamProps<T> = Base & {
  children?: T;
  color?: string;
  radius?: number;
  intensity?: number;
};
export type DockProps<T> = Base & {
  label?: string;
  material?: "glass" | "solid";
  items: readonly {
    label: string;
    icon: T;
    href?: string;
    active?: boolean;
    onClick?: () => void;
  }[];
  orientation?: "horizontal" | "vertical";
  magnify?: number;
  iconSize?: number;
  gap?: number;
  radius?: number;
};
export type UsageProps = Base & {
  label?: string;
  value?: number | null;
  unit?: string;
  limit?: number;
  privacy?: boolean;
  compact?: boolean;
  onClick?: () => void;
};
type Attrs = Record<
  string,
  string | boolean | undefined | Record<string, string> | ((event: PointerEvent) => void)
>;
export type Render<T> = (tag: string, attrs: Attrs, ...children: T[]) => T;
const common = (name: string, p: Base) => ({
  className: ["lui", "lui-" + name, p.className].filter(Boolean).join(" "),
  "data-theme": p.theme,
  "data-mode": p.mode,
  "data-size": p.size,
});
const clamp = (x: number, min: number, max: number) =>
  Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : min;
const badgeLabels = {
  neutral: "未连接",
  loading: "同步中",
  live: "运行中",
  stale: "已过期",
  error: "异常",
};
export function views<T>(h: Render<T>) {
  const text = (s: string) => s as T;
  return {
    SegmentedControl(p: SegmentProps<T>) {
      const current = p.options.findIndex((o) => o.value === p.value);
      return h(
        "div",
        {
          ...common("segments", p),
          role: "group",
          "aria-label": p.label,
          "data-variant": p.variant,
          style: {
            "--lui-i": String(current),
            "--lui-n": String(Math.max(1, p.options.length)),
          },
          "data-empty": String(current < 0),
        },
        ...p.options.map((o, i) =>
          h(
            "button",
            {
              type: "button",
              key: o.value,
              disabled: o.disabled,
              "aria-pressed": String(i === current),
              onClick: () => {
                if (!o.disabled && o.value !== p.value) p.onChange?.(o.value);
              },
            },
            o.label,
          ),
        ),
      );
    },
    StatusBadge(p: BadgeProps) {
      return h(
        "span",
        { ...common("badge", p), role: "status", "data-state": p.state },
        text(p.label ?? badgeLabels[p.state]),
      );
    },
    BeamCard(p: BeamProps<T>) {
      const strength = p.intensity == null ? 0.78 : clamp(p.intensity, 0, 1);
      return h(
        "div",
        {
          ...common("beam", p),
          style: {
            "--lui-beam": p.color ?? "var(--lui-accent)",
            "--lui-radius": clamp(p.radius ?? 200, 50, 600) + "px",
            "--lui-beam-alpha": String(strength),
          },
          onPointerMove: (e: PointerEvent) => {
            if (
              e.pointerType === "touch" ||
              matchMedia("(prefers-reduced-motion: reduce)").matches
            )
              return;
            const node = e.currentTarget as HTMLElement,
              rect = node.getBoundingClientRect();
            node.style.setProperty("--lui-x", (e.clientX - rect.left) * node.offsetWidth / (rect.width || 1) + "px");
            node.style.setProperty("--lui-y", (e.clientY - rect.top) * node.offsetHeight / (rect.height || 1) + "px");
          },
        },
        h("div", { className: "lui-content" }, p.children ?? text("")),
      );
    },
    FloatingDock(p: DockProps<T>) {
      const vertical = p.orientation === "vertical";
      const reset = (e: Event) =>
        Array.from((e.currentTarget as HTMLElement).children).forEach((item) =>
          (item as HTMLElement).style.removeProperty("--lui-zoom"),
        );
      return h(
        "nav",
        {
          ...common("dock", p),
          "aria-label": p.label ?? "快捷导航",
          "data-orientation": p.orientation,
          "data-material": p.material,
          style: {
            "--lui-icon": clamp(p.iconSize ?? 38, 20, 72) + "px",
            "--lui-gap": clamp(p.gap ?? 10, 0, 32) + "px",
            "--lui-round": p.radius == null ? "var(--lui-r)" : clamp(p.radius, 0, 50) + "px",
          },
          onPointerLeave: reset,
          onPointerCancel: reset,
          onPointerMove: (e: PointerEvent) => {
            if (
              e.pointerType === "touch" ||
              matchMedia("(prefers-reduced-motion: reduce)").matches
            )
              return;
            const nodes = Array.from(
              (e.currentTarget as HTMLElement).children,
            ) as HTMLElement[];
            const dock = e.currentTarget as HTMLElement
            const bounds = dock.getBoundingClientRect()
            const factor = vertical ? dock.offsetHeight / (bounds.height || 1) : dock.offsetWidth / (bounds.width || 1)
            const scales = nodes.map((node) => {
              const r = node.getBoundingClientRect(),
                d = vertical
                  ? e.clientY - r.top - r.height / 2
                  : e.clientX - r.left - r.width / 2;
              return (
                1 +
                clamp(p.magnify ?? 0.35, 0, 0.75) * Math.exp(-((d * factor / 46) ** 2))
              );
            });
            nodes.forEach((node, i) =>
              node.style.setProperty("--lui-zoom", String(scales[i])),
            );
          },
        },
        ...p.items.map((it, i) =>
          h(
            it.href ? "a" : "button",
            {
              key: String(i),
              type: it.href ? undefined : "button",
              href: it.href,
              "aria-label": it.label,
              title: it.label,
              "aria-current": it.active ? "page" : undefined,
              onClick: it.onClick,
            },
            h("span", { "aria-hidden": "true" }, it.icon),
          ),
        ),
      );
    },
    UsageCapsule(p: UsageProps) {
      const has = typeof p.value === "number" && Number.isFinite(p.value);
      const ratio =
        !p.privacy && has && p.limit && p.limit > 0
          ? clamp(p.value! / p.limit, 0, 1)
          : 0;
      return h(
        p.onClick ? "button" : "div",
        {
          ...common("usage", p),
          type: p.onClick ? "button" : undefined,
          onClick: p.onClick,
          style: { "--lui-ratio": ratio * 100 + "%" },
        },
        h("i", { "aria-hidden": "true" }),
        h("span", {}, text(p.privacy ? "隐私模式" : (p.label ?? "本次用量"))),
        h(
          "strong",
          {},
          text(
            p.privacy
              ? "••••"
              : has
                ? new Intl.NumberFormat("zh-CN", {
                    notation: p.compact ? "compact" : "standard",
                    maximumFractionDigits: 2,
                  }).format(p.value!) + (p.unit ? " " + p.unit : "")
                : "—",
          ),
        ),
      );
    },
  };
}

export {
  seatPicker,
  defaultSeatMap,
  formatSeatHint,
  formatSeatPrice,
  registerSeatPickerEffects,
  getSeatPickerEffects,
  DEFAULT_SEAT_ROWS,
  DEFAULT_SEAT_COLUMNS,
  type SeatPosition,
  type SeatOption,
  type SeatPriceUpdate,
  type SeatPickerEffects,
  type SeatPickerProps,
} from "./seat.js";
