import { useId } from "react";

function Disc({ uid, rimWidth, auraWidth }: { uid: string; rimWidth: number; auraWidth: number }) {
  return (
    <>
      <circle cx="0" cy="0" r="44" fill={`url(#${uid}-disc)`} />
      <ellipse cx="-14" cy="-16" rx="18" ry="12" fill={`url(#${uid}-sheen)`} />
      <g
        fill="none"
        strokeWidth={auraWidth}
        strokeLinecap="round"
        opacity="0.28"
        vectorEffect="non-scaling-stroke"
      >
        <path
          d="M-44 0 A44 44 0 0 1 0 -44"
          stroke={`url(#${uid}-q1)`}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M0 -44 A44 44 0 0 1 44 0"
          stroke={`url(#${uid}-q2)`}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M44 0 A44 44 0 0 1 0 44"
          stroke={`url(#${uid}-q3)`}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M0 44 A44 44 0 0 1 -44 0"
          stroke={`url(#${uid}-q4)`}
          vectorEffect="non-scaling-stroke"
        />
      </g>
      <g fill="none" strokeWidth={rimWidth} strokeLinecap="round">
        <path
          d="M-44 0 A44 44 0 0 1 0 -44"
          stroke={`url(#${uid}-q1)`}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M0 -44 A44 44 0 0 1 44 0"
          stroke={`url(#${uid}-q2)`}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M44 0 A44 44 0 0 1 0 44"
          stroke={`url(#${uid}-q3)`}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M0 44 A44 44 0 0 1 -44 0"
          stroke={`url(#${uid}-q4)`}
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </>
  );
}

export function Logo({ large = false }: { large?: boolean }) {
  const uid = `yl-${useId().replace(/:/g, "")}`;
  const rimWidth = large ? 2.4 : 1.65;
  const auraWidth = large ? 6.5 : 3.8;

  return (
    <svg className={large ? "logo logo--large" : "logo"} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id={`${uid}-disc`} cx="50%" cy="50%" r="54%">
          <stop offset="0%" stopColor="#0b0c10" stopOpacity="0.62" />
          <stop offset="72%" stopColor="#12141c" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#1d202c" stopOpacity="0.92" />
        </radialGradient>
        <radialGradient id={`${uid}-sheen`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-flare`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff8d6" stopOpacity="0.95" />
          <stop offset="30%" stopColor="#ffe8a3" stopOpacity="0.55" />
          <stop offset="66%" stopColor="#ffb86c" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#ffb86c" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={`${uid}-q1`}
          gradientUnits="userSpaceOnUse"
          x1="-44"
          y1="0"
          x2="0"
          y2="-44"
        >
          <stop offset="0%" stopColor="#ff5e5b" />
          <stop offset="100%" stopColor="#e1308a" />
        </linearGradient>
        <linearGradient
          id={`${uid}-q2`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="-44"
          x2="44"
          y2="0"
        >
          <stop offset="0%" stopColor="#e1308a" />
          <stop offset="48%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient
          id={`${uid}-q3`}
          gradientUnits="userSpaceOnUse"
          x1="44"
          y1="0"
          x2="0"
          y2="44"
        >
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="52%" stopColor="#4ee6c8" />
          <stop offset="100%" stopColor="#e8cd72" />
        </linearGradient>
        <linearGradient
          id={`${uid}-q4`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="44"
          x2="-44"
          y2="0"
        >
          <stop offset="0%" stopColor="#e8cd72" />
          <stop offset="35%" stopColor="#fff6cc" />
          <stop offset="72%" stopColor="#ff9e57" />
          <stop offset="100%" stopColor="#ff5e5b" />
        </linearGradient>
        <clipPath id={`${uid}-back`}>
          <rect x="50" y="0" width="50" height="100" />
        </clipPath>
        <clipPath id={`${uid}-front`}>
          <rect x="0" y="0" width="50" height="100" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${uid}-back)`} opacity="0.68">
        <g transform="translate(50 50) scale(0.545 1)">
          <g className="logo__spin-v">
            <Disc uid={uid} rimWidth={rimWidth} auraWidth={auraWidth} />
          </g>
        </g>
      </g>

      <g transform="translate(50 50) scale(1 0.545)">
        <g className="logo__spin-h">
          <Disc uid={uid} rimWidth={rimWidth} auraWidth={auraWidth} />
        </g>
      </g>

      <g clipPath={`url(#${uid}-front)`}>
        <g transform="translate(50 50) scale(0.545 1)">
          <g className="logo__spin-v">
            <Disc uid={uid} rimWidth={rimWidth} auraWidth={auraWidth} />
          </g>
        </g>
      </g>

      <circle cx="28.9" cy="71.1" r="15" fill={`url(#${uid}-flare)`} className="logo__flare" />
    </svg>
  );
}
