import { useId } from "react";

function Ring({ uid, rimWidth, auraWidth }: { uid: string; rimWidth: number; auraWidth: number }) {
  return (
    <>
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
      <circle
        cx="0"
        cy="0"
        r="44"
        fill="none"
        stroke="#ffffff"
        strokeWidth={rimWidth > 2.5 ? 0.7 : 0.55}
        opacity="0.22"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
}

export function Logo({ large = false }: { large?: boolean }) {
  const uid = `yl-${useId().replace(/:/g, "")}`;
  const rimWidth = large ? 2.8 : 2.3;
  const auraWidth = large ? 7.2 : 5.4;

  return (
    <svg className={large ? "logo logo--large" : "logo"} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id={`${uid}-cut`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000000" />
          <stop offset="42%" stopColor="#000000" />
          <stop offset="100%" stopColor="#ffffff" />
        </radialGradient>
        <radialGradient id={`${uid}-flare`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff8d6" stopOpacity="0.92" />
          <stop offset="36%" stopColor="#fde68a" stopOpacity="0.42" />
          <stop offset="68%" stopColor="#fb923c" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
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
          <stop offset="52%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#eab308" />
        </linearGradient>
        <linearGradient
          id={`${uid}-q4`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="44"
          x2="-44"
          y2="0"
        >
          <stop offset="0%" stopColor="#eab308" />
          <stop offset="35%" stopColor="#fde68a" />
          <stop offset="72%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#ff5e5b" />
        </linearGradient>
        <mask id={`${uid}-v-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <rect x="0" y="0" width="100" height="100" fill="#ffffff" />
          <circle cx="71.07" cy="28.93" r="7" fill={`url(#${uid}-cut)`} />
          <circle cx="71.07" cy="71.07" r="7" fill={`url(#${uid}-cut)`} />
        </mask>
        <mask id={`${uid}-h-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <rect x="0" y="0" width="100" height="100" fill="#ffffff" />
          <circle cx="28.93" cy="28.93" r="7" fill={`url(#${uid}-cut)`} />
        </mask>
      </defs>

      <g mask={`url(#${uid}-v-mask)`}>
        <g transform="translate(50 50) scale(0.545 1)">
          <g className="logo__spin-v">
            <Ring uid={uid} rimWidth={rimWidth} auraWidth={auraWidth} />
          </g>
        </g>
      </g>

      <g mask={`url(#${uid}-h-mask)`}>
        <g transform="translate(50 50) scale(1 0.545)">
          <g className="logo__spin-h">
            <Ring uid={uid} rimWidth={rimWidth} auraWidth={auraWidth} />
          </g>
        </g>
      </g>

      <circle cx="28.93" cy="71.07" r="11" fill={`url(#${uid}-flare)`} className="logo__flare" />
    </svg>
  );
}
