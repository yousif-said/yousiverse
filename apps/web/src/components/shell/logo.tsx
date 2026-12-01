const MEDIA_HUES = ["movie", "tv", "game", "book"] as const;

/** One arm of the galaxy: a spiral that thins as it leaves the center. Drawn four times. */
const ARM =
  "M14.02 11.97 L14.46 11.65 L14.88 11.46 L15.37 11.35 L15.93 11.34 L16.54 11.44 L17.18 11.67 L17.81 12.05 L18.42 12.57 L18.96 13.24 L19.41 14.06 L19.74 15.02 L19.90 16.09 L19.87 17.25 L19.63 18.47 L19.14 19.71 L18.40 20.93 L17.40 22.07 L16.14 23.09 L14.63 23.93 L12.89 24.52 L10.95 24.84 L8.85 24.81 L8.83 25.31 L10.98 25.44 L13.04 25.21 L14.93 24.68 L16.62 23.87 L18.08 22.84 L19.29 21.63 L20.23 20.31 L20.90 18.91 L21.32 17.48 L21.48 16.07 L21.40 14.71 L21.11 13.44 L20.64 12.28 L20.00 11.26 L19.23 10.39 L18.36 9.69 L17.42 9.16 L16.44 8.81 L15.44 8.62 L14.46 8.60 L13.51 8.74 L12.73 8.94Z";

/**
 * A small galaxy: four arms, one in each medium's color, turning slowly around one bright point.
 * Everything a person watches, plays, and reads, in one orbit. It always turns, slowly and calmly,
 * and stops for anyone who asks for less motion.
 */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 28 28" aria-hidden="true">
      <g className="logo__swirl">
        {MEDIA_HUES.map((type, index) => (
          <path
            key={type}
            d={ARM}
            fill={`var(--${type})`}
            stroke={`var(--${type})`}
            transform={`rotate(${index * 90} 14 14)`}
          />
        ))}
      </g>
      <circle className="logo__core" cx="14" cy="14" r="2.1" fill="var(--fg)" />
    </svg>
  );
}
