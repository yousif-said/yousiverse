/** One arm of the logo, around (0, 0): an outline that leaves the center and thins to a point. */
export const LOGO_ARM =
  "M10 8.4C9.2 10.3 8.8 15.4 5.4 20.3C2.1 25.2 -1.4 33.3 -10.1 37.7C-18.8 42.1 -33.2 48.9 -46.7 46.7C-60.1 44.4 -79.3 37.3 -90.8 24.3C-102.3 11.4 -114.2 -10.2 -115.9 -31.1C-117.6 -52 -113.4 -80.2 -101.1 -101.1C-88.8 -122 -66.3 -145.3 -41.9 -156.5C-17.6 -167.6 18.8 -171.2 45 -168.1C71.3 -165 103.9 -142.9 115.7 -137.9C102.8 -138.6 62.2 -146.8 38 -142C13.9 -137.2 -13.1 -123 -29.2 -109.1C-45.4 -95.3 -54.4 -74.4 -58.7 -58.7C-63 -43 -59.6 -25.6 -55.1 -14.8C-50.5 -3.9 -38.5 3.9 -31.3 6.7C-24.1 9.4 -15.1 2.5 -11.9 1.7";

/** What marks an arm's medium: a drawing, and how its line is drawn. */
type Mark = { d: string; cap: "butt" | "round"; width: number };

type Arm = {
  color: string;
  /** How far round the center the arm is turned. */
  turn: number;
  /** The mark as it is drawn finely, where the logo is large. */
  mark: Mark;
  /** The same mark made bolder and plainer, so it still shows where the logo is small. */
  bold: Mark;
};

/** The four arms: a film reel (red), a D-pad (purple), a book's pages (yellow), a TV's antenna (blue). */
export const LOGO_ARMS: Arm[] = [
  {
    color: "#ff5a36",
    turn: 0,
    mark: {
      d: "M-48 -109a15 15 0 1 1 -30 0a15 15 0 1 1 30 0M-63 -117h.1M-55.4 -111.5h.1M-58.3 -102.5h.1M-67.7 -102.5h.1M-70.6 -111.5h.1",
      cap: "round",
      width: 4.5,
    },
    bold: {
      d: "M-42 -106a18 18 0 1 1 -36 0a18 18 0 1 1 36 0M-60 -106h.1",
      cap: "round",
      width: 10,
    },
  },
  {
    color: "#a04bff",
    turn: 90,
    mark: { d: "M114 -75v30M99 -60h30", cap: "butt", width: 11 },
    bold: { d: "M108 -79v46M85 -56h46", cap: "butt", width: 16 },
  },
  {
    color: "#ffb33c",
    turn: 180,
    mark: {
      d: "M-75 154C-30 162 25 150 62 114M-74 158C-28 168 30 156 66 119M-73 163C-25 173 34 161 71 123",
      cap: "round",
      width: 2.5,
    },
    bold: { d: "M-30 142C8 142 40 126 58 100M-22 126C6 124 30 112 44 92", cap: "round", width: 7 },
  },
  {
    color: "#40d0e8",
    turn: 270,
    mark: {
      d: "M-144 60L-154 80M-144 60L-169 64M-154 78a2 2 0 1 1 -.1 0M-169 62a2 2 0 1 1 -.1 0",
      cap: "round",
      width: 5,
    },
    bold: { d: "M-142 58L-158 100M-142 58L-182 70", cap: "round", width: 11 },
  },
];

/** The logo as an SVG file, for pictures drawn on the server. The app itself uses `Logo`. */
export function logoSvg(): string {
  const arms = LOGO_ARMS.map(
    ({ color, turn, mark }) =>
      `<path d="${LOGO_ARM}" transform="rotate(${turn})" fill="${color}" fill-opacity=".14" stroke="${color}" stroke-width="7"/><path d="${mark.d}" fill="none" stroke="${color}" stroke-width="${mark.width}" stroke-linecap="${mark.cap}"/>`,
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-190 -190 380 380" stroke-linejoin="round" stroke-linecap="round">${arms}<circle r="12" fill="#fff"/></svg>`;
}
