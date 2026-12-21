import { useId } from "react";
import {
  ArrowUpRight,
  Aperture,
  Compass,
  Music2,
  MessagesSquare,
  FolderClosed,
  Camera,
  CalendarDays,
  Sparkles,
} from "lucide-react";

export function Landscape() {
  const uid = "sky" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const shades = [
    ["#817adc", "#ffad9f", "#ffd6a0"],
    ["#f88878", "#ef7690"],
    ["#e57087", "#9c539a"],
    ["#954f9a", "#5c3a86"],
    ["#573477", "#2c225c"],
  ];
  const paths = [
    "M-5 216 Q38 206 76 193 L134 180 167 175 211 162 235 165 261 157 288 159 314 149 339 153 365 144 395 149 432 139 467 133 501 121 541 130 590 111 620 116 652 105 685 110 728 93 774 102 821 82 821 358 -5 358Z",
    "M-5 135 35 139 92 158 132 160 156 169 190 169 253 194 287 194 337 207 394 209 431 223 457 217 498 219 550 201 582 202 645 183 687 179 767 159 819 155 819 360 -5 360Z",
    "M-5 209 46 199 86 208 119 225 200 231 224 240 278 242 326 251 399 246 458 225 510 212 558 191 603 185 644 165 670 165 704 150 739 152 778 141 815 134 815 358 -5 358Z",
    "M-5 171 Q36 189 75 199 L103 209 165 229 233 243 275 253 310 266 384 279 442 277 520 264 621 242 657 229 709 221 755 201 810 189 810 356 -5 356Z",
  ];
  return (
    <svg
      className="art"
      aria-hidden="true"
      viewBox="0 0 800 340"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        {shades.map((stops, i) => (
          <linearGradient
            key={i}
            id={uid + i}
            x1="0"
            x2={i === 0 ? ".18" : ".32"}
            y2="1"
          >
            {stops.map((c, j) => (
              <stop key={c} offset={j / (stops.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={uid + "light"}>
          <stop stopColor="#ffeaa2" />
          <stop offset="1" stopColor="#ffd19b" stopOpacity="0" />
        </radialGradient>
        <filter id={uid + "grain"}>
          <feTurbulence
            baseFrequency=".7"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <path fill={"url(#" + uid + "0)"} d="M0 0H800V340H0Z" />
      <ellipse
        cx="535"
        cy="138"
        rx="345"
        ry="163"
        fill={"url(#" + uid + "light)"}
      />
      <circle cx="535" cy="109" r="33" fill="#fff3c5" />
      {paths.map((d, i) => (
        <path key={i} d={d} fill={"url(#" + uid + (i + 1) + ")"} />
      ))}
      <path
        d="M0 0H800V340H0Z"
        opacity=".135"
        filter={"url(#" + uid + "grain)"}
        style={{ mixBlendMode: "soft-light" }}
      />
    </svg>
  );
}
export const icons = [
  Compass,
  FolderClosed,
  Camera,
  Music2,
  MessagesSquare,
  CalendarDays,
];
export const labels = ["探索", "文件", "相机", "音乐", "消息", "日历"];
export function AppIcon({ i }: { i: number }) {
  const Icon = icons[i];
  return (
    <span className={"app-icon ai" + i}>
      <Icon
        size="63%"
        strokeWidth={i === 1 ? 1.6 : 2.1}
        fill={i === 1 || i === 3 ? "#fff" : "none"}
      />
    </span>
  );
}
export function Waves() {
  return (
    <svg
      className="art"
      aria-hidden="true"
      viewBox="0 0 320 150"
      preserveAspectRatio="none"
    >
      {Array.from({ length: 42 }, (_, i) => (
        <path
          key={i}
          d={
            "M-10 " +
            (97 + i * 1.4) +
            " C95 " +
            (43 + i * 1.65) +
            " 113 " +
            (199 - i * 2.75) +
            " 215 " +
            (85 + i * 0.82) +
            " S325 " +
            (27 - i * 1.2) +
            " 369 " +
            (45 + i * 1.67)
          }
          stroke={i < 18 ? "#9feaff" : i < 27 ? "#8b98ff" : "#ae81ff"}
          strokeWidth=".68"
          opacity={0.68 - i * 0.012}
          fill="none"
        />
      ))}
    </svg>
  );
}
export function BeamArt() {
  return (
    <div className="beam-art">
      <Waves />
      <Aperture size={22} strokeWidth={1.6} />
      <b>Aurora</b>
      <ArrowUpRight size={20} strokeWidth={1.7} />
    </div>
  );
}
export function InspirationArt({ id }: { id: string }) {
  return id === "shortcut-bar" ? (
    <div className="keys">
      <kbd>⌘</kbd>
      <kbd>⇧</kbd>
      <kbd>K</kbd>
    </div>
  ) : id === "aurora-background" ? (
    <div className="aurora">
      <Sparkles />
    </div>
  ) : (
    <div className="inspire-symbol">
      <Aperture size={50} strokeWidth={1.25} />
    </div>
  );
}
