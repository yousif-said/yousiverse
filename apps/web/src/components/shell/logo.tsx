import { LOGO_ARM, LOGO_ARMS } from "@/lib/logo";

/**
 * The logo: four arms, one for each kind of title, turning round one bright point. It always
 * turns, and stops for anyone who asks for less motion. Each arm carries its medium's mark,
 * drawn finely when `large` and boldly at the size the sidebar shows.
 */
export function Logo({ large = false }: { large?: boolean }) {
  return (
    <svg className={large ? "logo logo--large" : "logo"} viewBox="-190 -190 380 380" aria-hidden>
      <g className="logo__swirl">
        {LOGO_ARMS.map(({ color, turn, mark, bold }) => {
          const { d, cap, width, at } = large ? mark : bold;
          return (
            <g key={color} stroke={color}>
              <path className="logo__arm" d={LOGO_ARM} fill={color} transform={`rotate(${turn})`} />
              <path d={d} fill="none" strokeWidth={width} strokeLinecap={cap} transform={at} />
            </g>
          );
        })}
      </g>
      <circle className="logo__core" r={large ? 12 : 22} fill="var(--fg)" />
    </svg>
  );
}
