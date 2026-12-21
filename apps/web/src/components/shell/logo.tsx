import { useId } from "react";

type Variant = "h" | "v";

const ARC_Q1 = "M4 50 A46 46 0 0 1 50 4";
const ARC_Q2 = "M50 4 A46 46 0 0 1 96 50";
const ARC_Q3 = "M96 50 A46 46 0 0 1 50 96";
const ARC_Q4 = "M50 96 A46 46 0 0 1 4 50";

const INNER_Q1 = "M6.5 50 A43.5 43.5 0 0 1 50 6.5";
const INNER_Q2 = "M50 6.5 A43.5 43.5 0 0 1 93.5 50";
const INNER_Q3 = "M93.5 50 A43.5 43.5 0 0 1 50 93.5";
const INNER_Q4 = "M50 93.5 A43.5 43.5 0 0 1 6.5 50";

function DiscSvg({ uid, variant, large }: { uid: string; variant: Variant; large: boolean }) {
  const rimWidth = large ? 2.1 : 2.8;
  const auraWidth = large ? 5.2 : 6.4;
  const innerGlow = large ? 4.4 : 5.2;
  const isH = variant === "h";

  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id={`${uid}-glass`} cx="46%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#0b0c12" stopOpacity="0.22" />
          <stop offset="62%" stopColor="#10121c" stopOpacity="0.34" />
          <stop offset="88%" stopColor="#1a1d2b" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#2a2f44" stopOpacity="0.54" />
        </radialGradient>
        <radialGradient id={`${uid}-flare`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffbe8" stopOpacity="0.92" />
          <stop offset="34%" stopColor="#fde6a0" stopOpacity="0.46" />
          <stop offset="68%" stopColor="#f6a256" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#f6a256" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={`${uid}-q1`}
          gradientUnits="userSpaceOnUse"
          x1="4"
          y1="50"
          x2="50"
          y2="4"
        >
          {isH ? (
            <>
              <stop offset="0%" stopColor="#f44b4b" />
              <stop offset="100%" stopColor="#9d2767" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#f44b52" />
              <stop offset="100%" stopColor="#e04090" />
            </>
          )}
        </linearGradient>
        <linearGradient
          id={`${uid}-q2`}
          gradientUnits="userSpaceOnUse"
          x1="50"
          y1="4"
          x2="96"
          y2="50"
        >
          {isH ? (
            <>
              <stop offset="0%" stopColor="#7c3aed" />
              <stop offset="50%" stopColor="#5b7cfa" />
              <stop offset="100%" stopColor="#38bdf8" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#e04090" />
              <stop offset="48%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="#3b5998" />
            </>
          )}
        </linearGradient>
        <linearGradient
          id={`${uid}-q3`}
          gradientUnits="userSpaceOnUse"
          x1="96"
          y1="50"
          x2="50"
          y2="96"
        >
          {isH ? (
            <>
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="54%" stopColor="#7ef3e0" />
              <stop offset="100%" stopColor="#fff5d1" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#3b6978" />
              <stop offset="48%" stopColor="#6e9887" />
              <stop offset="100%" stopColor="#f0c44d" />
            </>
          )}
        </linearGradient>
        <linearGradient
          id={`${uid}-q4`}
          gradientUnits="userSpaceOnUse"
          x1="50"
          y1="96"
          x2="4"
          y2="50"
        >
          {isH ? (
            <>
              <stop offset="0%" stopColor="#fff8dc" />
              <stop offset="32%" stopColor="#f6b662" />
              <stop offset="70%" stopColor="#f26b4e" />
              <stop offset="100%" stopColor="#f44b4b" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#f0c44d" />
              <stop offset="42%" stopColor="#fff8dc" />
              <stop offset="72%" stopColor="#f6a256" />
              <stop offset="100%" stopColor="#f44b52" />
            </>
          )}
        </linearGradient>
      </defs>

      <circle cx="50" cy="50" r="46" fill={`url(#${uid}-glass)`} />

      <g fill="none" strokeWidth={innerGlow} strokeLinecap="round" opacity="0.18">
        <path d={INNER_Q1} stroke={`url(#${uid}-q1)`} />
        <path d={INNER_Q2} stroke={`url(#${uid}-q2)`} />
        <path d={INNER_Q3} stroke={`url(#${uid}-q3)`} />
        <path d={INNER_Q4} stroke={`url(#${uid}-q4)`} />
      </g>

      <g fill="none" strokeWidth={auraWidth} strokeLinecap="round" opacity="0.24">
        <path d={ARC_Q1} stroke={`url(#${uid}-q1)`} />
        <path d={ARC_Q2} stroke={`url(#${uid}-q2)`} />
        <path d={ARC_Q3} stroke={`url(#${uid}-q3)`} />
        <path d={ARC_Q4} stroke={`url(#${uid}-q4)`} />
      </g>

      <g fill="none" strokeWidth={rimWidth} strokeLinecap="round">
        <path d={ARC_Q1} stroke={`url(#${uid}-q1)`} />
        <path d={ARC_Q2} stroke={`url(#${uid}-q2)`} />
        <path d={ARC_Q3} stroke={`url(#${uid}-q3)`} />
        <path d={ARC_Q4} stroke={`url(#${uid}-q4)`} />
      </g>

      <circle cx="24" cy="80" r="14" fill={`url(#${uid}-flare)`} />
      <path
        d="M44 95.6 A46 46 0 0 1 7.2 66.9"
        fill="none"
        stroke="#fffbe8"
        strokeWidth={large ? 2.4 : 3}
        opacity="0.92"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ large = false }: { large?: boolean }) {
  const uid = `yl-${useId().replace(/:/g, "")}`;
  return (
    <span className={large ? "logo logo--large" : "logo"} aria-hidden>
      <span className="logo__stage">
        <span className="logo__disc logo__disc--v">
          <DiscSvg uid={`${uid}-v`} variant="v" large={large} />
        </span>
        <span className="logo__disc logo__disc--h">
          <DiscSvg uid={`${uid}-h`} variant="h" large={large} />
        </span>
      </span>
    </span>
  );
}
