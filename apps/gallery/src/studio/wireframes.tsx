import type { ReactNode } from "react";
import type { Asset } from "./presets";

const S = "#8e93ab";
const L = "#c8cde0";
const F = "#eef0f8";
const A = "#6d52e8";
const AL = "#e8e3ff";

function Frame({
  children,
  viewBox = "0 0 120 76",
}: {
  children: ReactNode;
  viewBox?: string;
}) {
  return (
    <svg
      className="st-wire"
      viewBox={viewBox}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const dots = (
  cols: number,
  rows: number,
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  r = 1.6,
  fill = L,
) =>
  Array.from({ length: cols * rows }, (_, i) => {
    const cx = x0 + (i % cols) * dx;
    const cy = y0 + Math.floor(i / cols) * dy;
    return <circle key={i} cx={cx} cy={cy} r={r} fill={fill} />;
  });

export function Wireframe({ item }: { item: Asset }) {
  switch (item) {
    case "frame":
      return (
        <Frame>
          <rect
            x="22"
            y="14"
            width="76"
            height="48"
            rx="7"
            stroke={S}
            strokeWidth="1.6"
            strokeDasharray="4 3"
            fill="#ffffff"
          />
          <rect x="20" y="12" width="4" height="4" rx="1" fill={A} />
          <rect x="96" y="12" width="4" height="4" rx="1" fill={A} />
          <rect x="20" y="60" width="4" height="4" rx="1" fill={A} />
          <rect x="96" y="60" width="4" height="4" rx="1" fill={A} />
        </Frame>
      );
    case "text":
      return (
        <Frame>
          <path d="M30 22h24M42 22v26" stroke={A} strokeWidth="2.2" />
          <path d="M62 28h28M62 38h22M62 48h16" stroke={S} strokeWidth="1.8" />
        </Frame>
      );
    case "button":
      return (
        <Frame>
          <rect x="28" y="24" width="64" height="28" rx="8" fill={AL} stroke={A} strokeWidth="1.5" />
          <path d="M46 38h28" stroke={A} strokeWidth="2.2" />
        </Frame>
      );

    // 工具栏
    case "toolbar":
      return (
        <Frame>
          <rect
            x="12"
            y="24"
            width="96"
            height="28"
            rx="8"
            fill="#ffffff"
            stroke={S}
            strokeWidth="1.4"
            strokeDasharray="4 3"
          />
          <path d="M60 33v10M55 38h10" stroke={A} strokeWidth="1.8" />
        </Frame>
      );
    case "navbar":
      return (
        <Frame>
          <rect x="10" y="25" width="100" height="26" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <circle cx="21" cy="38" r="4.5" fill={A} />
          <path d="M38 38h8M52 38h8M66 38h8" stroke={S} strokeWidth="1.8" />
          <rect x="86" y="32" width="18" height="12" rx="4" fill={A} />
        </Frame>
      );
    case "operations":
      return (
        <Frame>
          <rect x="10" y="25" width="100" height="26" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M20 38h16" stroke={S} strokeWidth="2.2" />
          <circle cx="62" cy="38" r="3" stroke={S} strokeWidth="1.4" />
          <rect x="70" y="33" width="12" height="10" rx="3" stroke={L} strokeWidth="1.3" />
          <rect x="86" y="32" width="18" height="12" rx="4" fill={A} />
        </Frame>
      );
    case "formatting":
      return (
        <Frame>
          <rect x="12" y="25" width="96" height="26" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="20" y="33" width="10" height="10" rx="2.5" fill={F} stroke={L} />
          <rect x="34" y="33" width="10" height="10" rx="2.5" fill={F} stroke={L} />
          <rect x="48" y="33" width="10" height="10" rx="2.5" fill={F} stroke={L} />
          <rect x="62" y="33" width="10" height="10" rx="2.5" fill={F} stroke={L} />
          <rect x="78" y="32" width="22" height="12" rx="4" fill={A} />
        </Frame>
      );
    case "mobile":
      return (
        <Frame>
          <rect x="14" y="24" width="92" height="28" rx="14" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <circle cx="28" cy="38" r="3.2" fill={L} />
          <circle cx="44" cy="38" r="3.2" fill={L} />
          <circle cx="60" cy="38" r="6.5" fill={A} />
          <path d="M60 35.2v5.6M57.2 38h5.6" stroke="#ffffff" strokeWidth="1.5" />
          <circle cx="76" cy="38" r="3.2" fill={L} />
          <circle cx="92" cy="38" r="3.2" fill={L} />
        </Frame>
      );
    case "pages":
      return (
        <Frame>
          <rect x="14" y="26" width="92" height="24" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M26 35l-3 3 3 3M94 35l3 3-3 3" stroke={S} strokeWidth="1.5" />
          <rect x="37" y="32" width="12" height="12" rx="3" fill={F} />
          <rect x="54" y="32" width="12" height="12" rx="3" fill={A} />
          <rect x="71" y="32" width="12" height="12" rx="3" fill={F} />
        </Frame>
      );

    // 按钮
    case "primary":
      return (
        <Frame>
          <rect x="26" y="25" width="68" height="26" rx="7" fill={A} />
          <path d="M46 38h28" stroke="#ffffff" strokeWidth="2.2" />
        </Frame>
      );
    case "secondary":
      return (
        <Frame>
          <rect x="26" y="25" width="68" height="26" rx="7" fill={AL} />
          <path d="M46 38h28" stroke={A} strokeWidth="2.2" />
        </Frame>
      );
    case "outlined":
      return (
        <Frame>
          <rect x="26" y="25" width="68" height="26" rx="7" fill="#ffffff" stroke={S} strokeWidth="1.5" />
          <path d="M46 38h28" stroke={S} strokeWidth="2" />
        </Frame>
      );
    case "round":
      return (
        <Frame>
          <rect x="26" y="25" width="68" height="26" rx="13" fill="#2d3047" />
          <path d="M44 38h24M64 34l4 4-4 4" stroke="#ffffff" strokeWidth="1.8" />
        </Frame>
      );
    case "create":
      return (
        <Frame>
          <rect x="26" y="25" width="68" height="26" rx="7" fill={A} />
          <path d="M44 34v8M40 38h8M56 38h20" stroke="#ffffff" strokeWidth="1.8" />
        </Frame>
      );
    case "download":
      return (
        <Frame>
          <rect x="26" y="25" width="68" height="26" rx="7" fill="#ffffff" stroke={S} strokeWidth="1.5" />
          <path d="M44 33v8M41 38l3 3 3-3M55 38h21" stroke={S} strokeWidth="1.7" />
        </Frame>
      );
    case "danger":
      return (
        <Frame>
          <rect x="26" y="25" width="68" height="26" rx="7" fill="#fbe7ea" stroke="#d95367" strokeWidth="1.4" />
          <path d="M46 38h28" stroke="#d95367" strokeWidth="2.2" />
        </Frame>
      );
    case "link":
      return (
        <Frame>
          <path d="M36 38h36M68 34l4 4-4 4" stroke={A} strokeWidth="2" />
        </Frame>
      );
    case "like":
      return (
        <Frame>
          <circle cx="60" cy="38" r="16" fill="#ffffff" stroke={L} strokeWidth="1.5" />
          <path
            d="M60 44.5s-6.5-4.1-6.5-8.2a3.6 3.6 0 0 1 6.5-2.1 3.6 3.6 0 0 1 6.5 2.1c0 4.1-6.5 8.2-6.5 8.2Z"
            stroke={A}
            strokeWidth="1.6"
            fill={AL}
          />
        </Frame>
      );
    case "gear":
      return (
        <Frame>
          <circle cx="60" cy="38" r="16" fill={AL} />
          <circle cx="60" cy="38" r="4.5" stroke={A} strokeWidth="1.7" />
          <path d="M60 29v2.5M60 44.5V47M51 38h2.5M66.5 38H69" stroke={A} strokeWidth="1.7" />
        </Frame>
      );

    // 模块
    case "banner":
      return (
        <Frame>
          <rect x="12" y="14" width="96" height="48" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M22 27h28M22 35h20" stroke={S} strokeWidth="2" />
          <rect x="22" y="43" width="18" height="9" rx="3" fill={A} />
          <rect x="44" y="43" width="16" height="9" rx="3" fill={F} stroke={L} />
          <circle cx="86" cy="38" r="13" fill={AL} stroke={A} strokeWidth="1.3" />
        </Frame>
      );
    case "benefits":
      return (
        <Frame>
          {[14, 46, 78].map((x) => (
            <g key={x}>
              <rect x={x} y="16" width="28" height="44" rx="6" fill="#ffffff" stroke={L} strokeWidth="1.3" />
              <rect x={x + 6} y="23" width="8" height="8" rx="2.5" fill={AL} />
              <path d={`M${x + 6} 39h14M${x + 6} 46h10`} stroke={S} strokeWidth="1.6" />
            </g>
          ))}
        </Frame>
      );
    case "cta":
      return (
        <Frame>
          <rect x="12" y="21" width="96" height="34" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M22 34h36M22 42h24" stroke={S} strokeWidth="1.9" />
          <rect x="76" y="31" width="22" height="14" rx="4" fill={A} />
        </Frame>
      );
    case "account":
      return (
        <Frame>
          <rect x="18" y="14" width="84" height="48" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <circle cx="34" cy="30" r="7" fill={AL} stroke={A} strokeWidth="1.3" />
          <path d="M47 27h26M47 34h18" stroke={S} strokeWidth="1.7" />
          <rect x="26" y="45" width="20" height="9" rx="3" fill={A} />
          <rect x="50" y="45" width="20" height="9" rx="3" fill={F} stroke={L} />
          <rect x="74" y="45" width="20" height="9" rx="3" fill={F} stroke={L} />
        </Frame>
      );
    case "confirm":
      return (
        <Frame>
          <rect x="22" y="15" width="76" height="46" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M32 27h26M32 35h44" stroke={S} strokeWidth="1.8" />
          <rect x="52" y="44" width="16" height="9" rx="3" fill={F} stroke={L} />
          <rect x="72" y="44" width="16" height="9" rx="3" fill={A} />
        </Frame>
      );
    case "task":
      return (
        <Frame>
          <rect x="16" y="22" width="88" height="32" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M26 33h24" stroke={S} strokeWidth="1.8" />
          <rect x="26" y="40" width="68" height="6" rx="3" fill={F} />
          <rect x="26" y="40" width="42" height="6" rx="3" fill={A} />
        </Frame>
      );
    case "input":
      return (
        <Frame>
          <rect x="14" y="24" width="92" height="28" rx="7" fill="#ffffff" stroke={S} strokeWidth="1.5" />
          <circle cx="27" cy="37" r="4" stroke={A} strokeWidth="1.5" />
          <path d="M30 40l2.8 2.8" stroke={A} strokeWidth="1.5" />
          <path d="M40 38h38" stroke={L} strokeWidth="2" />
        </Frame>
      );
    case "media":
      return (
        <Frame>
          <rect x="16" y="14" width="88" height="48" rx="8" fill="#ffffff" stroke={S} strokeWidth="1.4" />
          <circle cx="36" cy="28" r="5" fill={AL} stroke={A} strokeWidth="1.3" />
          <path d="M24 52l20-18 14 12 12-10 22 16" stroke={S} strokeWidth="1.6" />
        </Frame>
      );
    case "list":
      return (
        <Frame>
          {[16, 33, 50].map((y) => (
            <g key={y}>
              <rect x="16" y={y} width="88" height="12" rx="3.5" fill="#ffffff" stroke={L} strokeWidth="1.3" />
              <path d={`M24 ${y + 6}h34`} stroke={S} strokeWidth="1.8" />
              <path d={`M82 ${y + 6}h14`} stroke={L} strokeWidth="1.8" />
            </g>
          ))}
        </Frame>
      );

    // 首页骨架
    case "studio":
      return (
        <Frame>
          <rect x="12" y="10" width="96" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="18" y="16" width="84" height="8" rx="2.5" fill={F} stroke={L} />
          <rect x="18" y="28" width="14" height="32" rx="3" fill={AL} />
          <rect x="36" y="28" width="66" height="32" rx="4" fill={F} stroke={L} />
        </Frame>
      );
    case "landing":
      return (
        <Frame>
          <rect x="12" y="10" width="96" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="18" y="15" width="84" height="7" rx="2" fill={F} />
          <rect x="18" y="25" width="84" height="19" rx="3.5" fill={AL} />
          <rect x="18" y="48" width="25" height="12" rx="2.5" fill={F} stroke={L} />
          <rect x="47.5" y="48" width="25" height="12" rx="2.5" fill={F} stroke={L} />
          <rect x="77" y="48" width="25" height="12" rx="2.5" fill={F} stroke={L} />
        </Frame>
      );
    case "dashboard":
      return (
        <Frame>
          <rect x="12" y="10" width="96" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="18" y="15" width="84" height="7" rx="2" fill={F} />
          <rect x="18" y="26" width="44" height="34" rx="4" fill={F} stroke={L} />
          <circle cx="40" cy="43" r="11" stroke={A} strokeWidth="1.3" strokeDasharray="2 2.5" />
          <rect x="66" y="26" width="36" height="15" rx="3" fill={AL} />
          <rect x="66" y="45" width="36" height="15" rx="3" fill={F} stroke={L} />
        </Frame>
      );
    case "twin":
      return (
        <Frame>
          <rect x="12" y="10" width="96" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="20" y="18" width="36" height="40" rx="5" fill={AL} stroke={A} strokeWidth="1.2" />
          <circle cx="38" cy="38" r="10" stroke={A} strokeWidth="1.5" />
          <rect x="64" y="18" width="36" height="40" rx="5" fill={F} stroke={L} strokeWidth="1.2" />
          <circle cx="82" cy="38" r="10" stroke={S} strokeWidth="1.4" strokeDasharray="2 2.5" />
        </Frame>
      );

    // 导航组件
    case "FloatingDock":
      return (
        <Frame>
          <rect x="16" y="26" width="88" height="24" rx="12" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="24" y="33" width="10" height="10" rx="3" fill={F} stroke={L} />
          <rect x="38" y="32" width="11" height="11" rx="3" fill={AL} />
          <rect x="53" y="29" width="14" height="14" rx="4" fill={A} />
          <rect x="71" y="32" width="11" height="11" rx="3" fill={AL} />
          <rect x="86" y="33" width="10" height="10" rx="3" fill={F} stroke={L} />
        </Frame>
      );
    case "SegmentedControl":
      return (
        <Frame>
          <rect x="16" y="25" width="88" height="26" rx="8" fill={F} stroke={L} strokeWidth="1.2" />
          <rect x="20" y="29" width="26" height="18" rx="5" fill="#ffffff" stroke={A} strokeWidth="1.3" />
          <path d="M55 38h12M81 38h12" stroke={S} strokeWidth="1.8" />
        </Frame>
      );
    case "ShortcutBar":
      return (
        <Frame>
          {[16, 48, 80].map((x) => (
            <g key={x}>
              <rect x={x} y="29" width="12" height="16" rx="3.5" fill="#ffffff" stroke={S} strokeWidth="1.3" />
              <path d={`M${x + 16} 37h9`} stroke={L} strokeWidth="2" />
            </g>
          ))}
        </Frame>
      );

    // 图表与功能组件（简笔格点/线框）
    case "MapCard":
      return (
        <Frame>
          <rect x="12" y="12" width="96" height="52" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.3" />
          {dots(9, 4, 24, 22, 9, 10, 1.35, L)}
          <path d="M33 32 Q 56 18 78 32 T 96 42" stroke={A} strokeWidth="1.6" strokeDasharray="3 2.5" />
          <circle cx="33" cy="32" r="3.2" fill={A} />
          <circle cx="78" cy="32" r="2.6" fill={A} />
        </Frame>
      );
    case "PhotoMap":
      return (
        <Frame>
          <rect x="12" y="12" width="96" height="52" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.3" />
          {dots(7, 3, 24, 24, 12, 14, 1.2, "#dce0ee")}
          <path d="M40 44 Q 60 22 80 30" stroke={A} strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="28" y="34" width="20" height="18" rx="4" fill={AL} stroke={A} strokeWidth="1.4" />
          <rect x="70" y="20" width="20" height="18" rx="4" fill="#ffffff" stroke={S} strokeWidth="1.4" />
        </Frame>
      );
    case "PhotoStack":
      return (
        <Frame>
          <rect x="30" y="18" width="52" height="40" rx="6" fill={F} stroke={L} strokeWidth="1.3" transform="rotate(-7 56 38)" />
          <rect x="36" y="18" width="52" height="40" rx="6" fill="#ffffff" stroke={S} strokeWidth="1.4" transform="rotate(4 62 38)" />
          <path d="M44 48l11-11 8 8 6-5 11 8" stroke={A} strokeWidth="1.6" />
          <circle cx="51" cy="29" r="3" fill={AL} stroke={A} strokeWidth="1.2" />
        </Frame>
      );
    case "PhotoCompare":
      return (
        <Frame>
          <rect x="16" y="14" width="88" height="48" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="16" y="14" width="44" height="48" rx="7" fill={F} />
          <path d="M60 14v48" stroke={A} strokeWidth="1.6" />
          <circle cx="60" cy="38" r="7" fill="#ffffff" stroke={A} strokeWidth="1.5" />
          <path d="M58 36l-2 2 2 2M62 36l2 2-2 2" stroke={A} strokeWidth="1.3" />
        </Frame>
      );
    case "MetricCard":
      return (
        <Frame>
          <rect x="14" y="13" width="92" height="50" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M24 24h18M24 31h10" stroke={S} strokeWidth="2" />
          <path
            d="M24 53 L40 46 L54 49 L70 36 L84 40 L96 27"
            stroke={A}
            strokeWidth="1.9"
          />
          <circle cx="96" cy="27" r="2.6" fill={A} />
        </Frame>
      );
    case "ActivityHeatmap":
      return (
        <Frame>
          <rect x="14" y="14" width="92" height="48" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          {Array.from({ length: 28 }, (_, i) => {
            const col = i % 7;
            const row = Math.floor(i / 7);
            const lvl = (col * 3 + row * 5) % 4;
            const fill = [F, AL, "#b4a3fa", A][lvl];
            return (
              <rect
                key={i}
                x={23 + col * 11}
                y={22 + row * 9}
                width="7.5"
                height="6.5"
                rx="1.8"
                fill={fill}
              />
            );
          })}
        </Frame>
      );
    case "StatusOrb":
      return (
        <Frame>
          <circle cx="60" cy="38" r="21" fill={AL} stroke={A} strokeWidth="1.5" />
          <circle cx="60" cy="38" r="13" stroke={A} strokeWidth="1.3" strokeDasharray="3 2.5" />
          <path d="M45 38 Q 52 32 60 38 T 75 38" stroke={A} strokeWidth="1.7" />
        </Frame>
      );
    case "QuantumProgress":
      return (
        <Frame>
          <rect x="14" y="25" width="92" height="26" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="18" y="29" width="52" height="18" rx="5" fill={AL} />
          {dots(6, 2, 24, 34, 8, 8, 1.5, A)}
          <path d="M80 38h16" stroke={S} strokeWidth="2" />
        </Frame>
      );
    case "UsageCapsule":
      return (
        <Frame>
          <rect x="20" y="24" width="80" height="28" rx="14" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <circle cx="36" cy="38" r="6.5" stroke={F} strokeWidth="2.5" />
          <path d="M36 31.5a6.5 6.5 0 1 1-5.6 9.8" stroke={A} strokeWidth="2.5" />
          <path d="M50 35h32M50 42h20" stroke={S} strokeWidth="1.8" />
        </Frame>
      );
    case "StatusBadge":
      return (
        <Frame>
          <rect x="30" y="26" width="60" height="24" rx="12" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <circle cx="44" cy="38" r="3.8" fill={A} />
          <path d="M54 38h24" stroke={S} strokeWidth="2.2" />
        </Frame>
      );
    case "SeatPicker":
      return (
        <Frame>
          <rect x="14" y="8" width="92" height="60" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          {[14, 24, 39, 49].map((y, row) =>
            Array.from({ length: 6 }, (_, col) => {
              const x = 22 + col * 13;
              const selected = row === 3 && col === 3;
              const off = (row === 0 && col === 1) || (row === 1 && col === 4) || (row === 2 && col === 2) || (row === 3 && col === 5);
              return (
                <rect
                  key={`${row}-${col}`}
                  x={x}
                  y={y}
                  width="9.5"
                  height="6.5"
                  rx="2"
                  fill={selected ? "#2563eb" : off ? "#e2e6f0" : "#ffffff"}
                  stroke={selected ? "#2563eb" : off ? "none" : L}
                  strokeWidth="1"
                />
              );
            }),
          )}
          <path d="M22 35h74" stroke={F} strokeWidth="1.4" strokeDasharray="3 3" />
          <path d="M22 62h16M44 62h12" stroke={S} strokeWidth="1.8" />
          <rect x="74" y="58" width="24" height="7" rx="3.5" fill="#2563eb" />
        </Frame>
      );
    case "divider":
      return (
        <Frame>
          <path d="M18 38h84" stroke={S} strokeWidth="2" />
          <circle cx="18" cy="38" r="2.5" fill={A} />
          <circle cx="102" cy="38" r="2.5" fill={A} />
        </Frame>
      );
    case "sidebar":
      return (
        <Frame>
          <rect x="24" y="12" width="32" height="52" rx="6" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="29" y="18" width="22" height="7" rx="3" fill={AL} stroke={A} strokeWidth="1.2" />
          <path d="M30 32h18M30 40h15M30 48h17" stroke={S} strokeWidth="1.8" />
          <rect x="62" y="12" width="34" height="52" rx="6" fill={F} stroke={L} strokeWidth="1.2" strokeDasharray="3 2.5" />
        </Frame>
      );
    case "tabs":
      return (
        <Frame>
          <rect x="14" y="24" width="92" height="28" rx="8" fill={F} stroke={L} strokeWidth="1.4" />
          <rect x="18" y="28" width="26" height="20" rx="5" fill="#ffffff" stroke={A} strokeWidth="1.3" />
          <path d="M25 38h12" stroke={A} strokeWidth="1.8" />
          <path d="M54 38h12M78 38h14" stroke={S} strokeWidth="1.8" />
        </Frame>
      );
    case "info":
      return (
        <Frame>
          <rect x="24" y="12" width="72" height="52" rx="8" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="30" y="18" width="60" height="22" rx="4" fill={AL} />
          <path d="M32 48h34M32 55h46" stroke={S} strokeWidth="1.8" />
        </Frame>
      );
    case "statCard":
      return <Frame>
        <rect x="24" y="14" width="72" height="48" rx="7" fill={AL} stroke={L}/>
        <path d="M34 28h24" stroke={S} strokeWidth="2.5"/>
        <path d="M34 44h32" stroke={A} strokeWidth="7"/>
      </Frame>;
    case "stats":
      return (
        <Frame>
          <rect x="12" y="20" width="29" height="36" rx="6" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="45.5" y="20" width="29" height="36" rx="6" fill="#ffffff" stroke={A} strokeWidth="1.4" />
          <rect x="79" y="20" width="29" height="36" rx="6" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M18 32h14M18 42h17" stroke={S} strokeWidth="1.8" />
          <path d="M51.5 32h14M51.5 42h17" stroke={A} strokeWidth="1.8" />
          <path d="M85 32h14M85 42h17" stroke={S} strokeWidth="1.8" />
        </Frame>
      );
    case "table":
      return (
        <Frame>
          <rect x="14" y="14" width="92" height="48" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="15" y="15" width="90" height="12" rx="5" fill={F} />
          <path d="M15 27h90M15 39h90M15 51h90" stroke={L} strokeWidth="1.2" />
          <path d="M44 15v46M76 15v46" stroke={L} strokeWidth="1.1" />
          <path d="M22 21h14M52 21h16M84 21h12" stroke={A} strokeWidth="1.6" />
        </Frame>
      );
    case "admin":
      return (
        <Frame>
          <rect x="14" y="10" width="92" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="18" y="14" width="18" height="48" rx="4" fill={AL} />
          <rect x="40" y="14" width="62" height="10" rx="3" fill={F} />
          <rect x="40" y="28" width="18" height="12" rx="3" fill={F} stroke={L} strokeWidth="1" />
          <rect x="62" y="28" width="18" height="12" rx="3" fill={F} stroke={L} strokeWidth="1" />
          <rect x="84" y="28" width="18" height="12" rx="3" fill={F} stroke={L} strokeWidth="1" />
          <rect x="40" y="44" width="62" height="18" rx="3" fill="#ffffff" stroke={L} strokeWidth="1.1" />
        </Frame>
      );
    case "settings":
      return (
        <Frame>
          <rect x="14" y="10" width="92" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="18" y="14" width="18" height="48" rx="4" fill={F} />
          <path d="M44 22h24" stroke={A} strokeWidth="2" />
          <rect x="44" y="28" width="52" height="9" rx="3" fill={F} stroke={L} strokeWidth="1" />
          <rect x="44" y="41" width="52" height="9" rx="3" fill={F} stroke={L} strokeWidth="1" />
          <rect x="74" y="54" width="22" height="8" rx="3" fill={A} />
        </Frame>
      );
    case "listBoard":
      return (
        <Frame>
          <rect x="14" y="10" width="92" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <path d="M22 20h28" stroke={S} strokeWidth="2" />
          <rect x="82" y="15" width="16" height="9" rx="3" fill={A} />
          <rect x="22" y="28" width="42" height="8" rx="3" fill={F} stroke={L} strokeWidth="1" />
          <rect x="68" y="28" width="18" height="8" rx="3" fill={F} stroke={L} strokeWidth="1" />
          <rect x="22" y="40" width="76" height="7" rx="2.5" fill={F} />
          <rect x="22" y="50" width="76" height="7" rx="2.5" fill={F} />
        </Frame>
      );
    case "detailSplit":
      return (
        <Frame>
          <rect x="14" y="10" width="92" height="56" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          <rect x="20" y="16" width="52" height="22" rx="4" fill={F} stroke={L} strokeWidth="1" />
          <path d="M20 46h40M20 54h48" stroke={S} strokeWidth="1.8" />
          <rect x="77" y="16" width="23" height="44" rx="4" fill={F} stroke={L} strokeWidth="1" />
          <path d="M82 26h13M82 36h13M82 46h10" stroke={A} strokeWidth="1.5" />
        </Frame>
      );
    case "stepWizard":
      return (
        <Frame>
          <rect x="14" y="10" width="92" height="56" rx="7" fill={F} stroke={L} strokeWidth="1.4" />
          <rect x="26" y="14" width="68" height="48" rx="6" fill="#ffffff" stroke={L} strokeWidth="1.3" />
          <circle cx="44" cy="24" r="3" fill={A} />
          <path d="M47 24h10M63 24h10" stroke={L} strokeWidth="1.4" />
          <circle cx="60" cy="24" r="3" stroke={A} strokeWidth="1.3" fill="#ffffff" />
          <circle cx="76" cy="24" r="3" stroke={L} strokeWidth="1.3" fill="#ffffff" />
          <rect x="36" y="32" width="48" height="8" rx="2.5" fill={F} stroke={L} strokeWidth="1" />
          <rect x="36" y="43" width="48" height="7" rx="2.5" fill={F} stroke={L} strokeWidth="1" />
          <rect x="64" y="52" width="20" height="7" rx="2.5" fill={A} />
        </Frame>
      );
    case "login":
      return (
        <Frame>
          <rect x="14" y="10" width="92" height="56" rx="7" fill={F} stroke={L} strokeWidth="1.4" />
          <rect x="36" y="16" width="48" height="44" rx="6" fill="#ffffff" stroke={L} strokeWidth="1.3" />
          <path d="M48 24h24" stroke={S} strokeWidth="2" />
          <rect x="43" y="30" width="34" height="7" rx="2.5" fill={F} stroke={L} strokeWidth="1" />
          <rect x="43" y="40" width="34" height="7" rx="2.5" fill={F} stroke={L} strokeWidth="1" />
          <rect x="43" y="50" width="34" height="6" rx="2.5" fill={A} />
        </Frame>
      );
    case "drawer":
      return (
        <Frame>
          <rect x="14" y="12" width="92" height="52" rx="7" fill={F} stroke={L} strokeWidth="1.4" />
          <rect x="64" y="12" width="42" height="52" rx="6" fill="#ffffff" stroke={A} strokeWidth="1.4" />
          <path d="M72 22h18M72 32h26M72 40h22" stroke={S} strokeWidth="1.8" />
          <rect x="78" y="50" width="20" height="8" rx="3" fill={A} />
        </Frame>
      );
    case "toast":
      return (
        <Frame>
          <rect x="20" y="25" width="80" height="26" rx="10" fill="#2c3044" />
          <circle cx="33" cy="38" r="3.5" fill="#9c86ff" />
          <path d="M43 38h32" stroke="#ffffff" strokeWidth="2" />
          <rect x="81" y="33" width="12" height="10" rx="3" fill="#ffffff2e" />
        </Frame>
      );
    default:
      return (
        <Frame>
          <rect x="24" y="16" width="72" height="44" rx="7" fill="#ffffff" stroke={L} strokeWidth="1.4" />
          {dots(4, 2, 42, 32, 12, 12, 1.8, L)}
        </Frame>
      );
  }
}

export function SketchLayer({
  kind,
  name,
  options,
  active = 0,
  selectedSeat = "15A",
  confirmLabel = "就坐这里",
}: {
  kind: Asset;
  name: string;
  options?: string[];
  active?: number;
  selectedSeat?: string;
  confirmLabel?: string;
}) {
  switch (kind) {
    case "FloatingDock":
      return (
        <div className="ls-sketch ls-sk-bar ls-sk-dock" aria-hidden="true">
          <i />
          <i />
          <i className="is-main" />
          <i />
          <i />
        </div>
      );
    case "SegmentedControl": {
      const list = options?.length ? options.slice(0, 5) : ["选项一", "选项二", "选项三"];
      const idx = Math.min(Math.max(0, active), list.length - 1);
      return (
        <div className="ls-sketch ls-sk-bar ls-sk-seg" aria-hidden="true">
          {list.map((label, i) => (
            <span key={i} className={i === idx ? "is-active" : undefined}>
              {label}
            </span>
          ))}
        </div>
      );
    }
    case "ShortcutBar": {
      const list = options?.length ? options.slice(0, 4) : ["A", "B", "C"];
      return (
        <div className="ls-sketch ls-sk-bar ls-sk-keys" aria-hidden="true">
          {list.map((label, i) => (
            <div key={i}>
              <kbd>{String.fromCharCode(65 + i)}</kbd>
              {options?.length ? <span>{label}</span> : <i />}
            </div>
          ))}
        </div>
      );
    }
    case "UsageCapsule":
      return (
        <div className="ls-sketch ls-sk-bar ls-sk-usage" aria-hidden="true">
          <svg viewBox="0 0 28 28" fill="none">
            <circle cx="14" cy="14" r="10" stroke={F} strokeWidth="3.5" />
            <path d="M14 4a10 10 0 1 1-8.6 15" stroke={A} strokeWidth="3.5" strokeLinecap="round" />
          </svg>
          <span>{name}</span>
          <em>68%</em>
        </div>
      );
    case "StatusBadge":
      return (
        <div className="ls-sketch ls-sk-bar ls-sk-badge" aria-hidden="true">
          <i />
          <span>{name}</span>
        </div>
      );
    case "QuantumProgress":
      return (
        <div className="ls-sketch ls-sk-bar ls-sk-progress" aria-hidden="true">
          <div className="ls-sk-fill" />
          <span>{name}</span>
          <em>68%</em>
        </div>
      );
    case "SeatPicker": {
      const topRows = ["F", "E", "D"];
      const botRows = ["C", "B", "A"];
      const cols = [11, 12, 13, 14, 15, 16, 17, 18];
      const off = new Set(["12F", "15F", "17F", "11E", "12E", "14E", "17E", "18E", "11D", "16D", "12C", "14C", "15C", "17C", "14B", "16B", "18B", "11A", "13A", "16A", "18A"]);
      const rowOf = (r: string) => (
        <>
          <b>{r}</b>
          {cols.map((c) => {
            const id = `${c}${r}`;
            return (
              <i
                key={id}
                className={id === selectedSeat ? "is-on" : off.has(id) ? "is-off" : undefined}
              />
            );
          })}
        </>
      );
      return (
        <div className="ls-sketch ls-sk-seat" aria-hidden="true">
          <div className="ls-sk-seat-grid">
            {topRows.map((r) => (
              <span key={r} style={{ display: "contents" }}>{rowOf(r)}</span>
            ))}
            <span />
            <div className="ls-sk-seat-aisle">
              {cols.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
            {botRows.map((r) => (
              <span key={r} style={{ display: "contents" }}>{rowOf(r)}</span>
            ))}
          </div>
          <div className="ls-sk-seat-foot">
            <span>{name} · {selectedSeat}</span>
            <em>{confirmLabel}</em>
          </div>
        </div>
      );
    }
    default:
      return (
        <div className="ls-sketch ls-sk-card" aria-hidden="true">
          <Wireframe item={kind} />
          <span>{name}</span>
        </div>
      );
  }
}
