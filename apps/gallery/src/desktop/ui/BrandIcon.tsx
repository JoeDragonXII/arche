import { useId } from "react";

type IconProps = {
  size?: number;
  className?: string;
};

/**
 * Crisp inline vector Archē cube mark for compact chrome (topbar, menus).
 * Inline SVG ensures zero external asset dependencies in offline / WebView2 bundles.
 */
export function ArcheMark({ size = 24, className }: IconProps) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={`${uid}-t`}
          x1="18"
          y1="1"
          x2="18"
          y2="18"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#9678ff" />
          <stop offset="1" stopColor="#7250f6" />
        </linearGradient>
        <linearGradient
          id={`${uid}-l`}
          x1="2"
          y1="12"
          x2="17"
          y2="35"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#5d3cd8" />
          <stop offset="1" stopColor="#4527b8" />
        </linearGradient>
        <linearGradient
          id={`${uid}-r`}
          x1="34"
          y1="12"
          x2="19"
          y2="35"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#c3aeff" />
          <stop offset="1" stopColor="#9a7cff" />
        </linearGradient>
      </defs>
      <path
        d="M2.5 9.2 17 1.3Q18 .8 19 1.3L33.5 9.2 18 17.8Z"
        fill={`url(#${uid}-t)`}
      />
      <path
        d="M2.5 11.8 16.8 19.9V34.6L2.5 26.5Z"
        fill={`url(#${uid}-l)`}
      />
      <path
        d="M33.5 11.8 19.2 19.9V34.6L33.5 26.5Z"
        fill={`url(#${uid}-r)`}
      />
    </svg>
  );
}

/**
 * Full Archē Windows desktop application icon (squircle + sculpted isometric cube).
 * Matches assets/icon.svg and assets/icon.ico 1:1.
 */
export function ArcheAppIcon({ size = 48, className }: IconProps) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={`${uid}-bg`}
          x1="64"
          y1="32"
          x2="448"
          y2="480"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#281e59" />
          <stop offset="0.52" stopColor="#1d1542" />
          <stop offset="1" stopColor="#140f30" />
        </linearGradient>
        <radialGradient
          id={`${uid}-glow`}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(256 128) rotate(90) scale(268 290)"
        >
          <stop offset="0" stopColor="#8b6eff" stopOpacity="0.42" />
          <stop offset="0.6" stopColor="#6848df" stopOpacity="0.14" />
          <stop offset="1" stopColor="#140f30" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={`${uid}-rim`}
          x1="256"
          y1="24"
          x2="256"
          y2="488"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#cbbdff" stopOpacity="0.42" />
          <stop offset="0.35" stopColor="#8f75ff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient
          id={`${uid}-top`}
          x1="256"
          y1="92"
          x2="256"
          y2="254"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#ad94ff" />
          <stop offset="1" stopColor="#7a58ff" />
        </linearGradient>
        <linearGradient
          id={`${uid}-left`}
          x1="112"
          y1="186"
          x2="244"
          y2="420"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#6644e8" />
          <stop offset="1" stopColor="#4829c2" />
        </linearGradient>
        <linearGradient
          id={`${uid}-right`}
          x1="400"
          y1="186"
          x2="268"
          y2="420"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#d8cbff" />
          <stop offset="1" stopColor="#9e82ff" />
        </linearGradient>
      </defs>
      <rect x="24" y="24" width="464" height="464" rx="112" fill={`url(#${uid}-bg)`} />
      <rect x="24" y="24" width="464" height="464" rx="112" fill={`url(#${uid}-glow)`} />
      <rect
        x="25.5"
        y="25.5"
        width="461"
        height="461"
        rx="110.5"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="3"
      />
      <path
        d="M116 171.5 247 98.5Q256 93.5 265 98.5L396 171.5 256 249.5Z"
        fill={`url(#${uid}-top)`}
      />
      <path
        d="M116 197.5 244.5 270.5V414.5Q244.5 418.5 240.5 416.2L120.5 348.5Q116 346 116 340.5Z"
        fill={`url(#${uid}-left)`}
      />
      <path
        d="M396 197.5 267.5 270.5V414.5Q267.5 418.5 271.5 416.2L391.5 348.5Q396 346 396 340.5Z"
        fill={`url(#${uid}-right)`}
      />
      <path
        d="M256 96.5 389 170.5 256 244.5 123 170.5Z"
        stroke="#ece6ff"
        strokeOpacity="0.28"
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}
