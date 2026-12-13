/** One arm of the logo, around (0, 0): an outline that leaves the center and thins to a point. */
export const LOGO_ARM =
  "M10 8.4C9.2 10.3 8.8 15.4 5.4 20.3C2.1 25.2 -1.4 33.3 -10.1 37.7C-18.8 42.1 -33.2 48.9 -46.7 46.7C-60.1 44.4 -79.3 37.3 -90.8 24.3C-102.3 11.4 -114.2 -10.2 -115.9 -31.1C-117.6 -52 -113.4 -80.2 -101.1 -101.1C-88.8 -122 -66.3 -145.3 -41.9 -156.5C-17.6 -167.6 18.8 -171.2 45 -168.1C71.3 -165 103.9 -142.9 115.7 -137.9C102.8 -138.6 62.2 -146.8 38 -142C13.9 -137.2 -13.1 -123 -29.2 -109.1C-45.4 -95.3 -54.4 -74.4 -58.7 -58.7C-63 -43 -59.6 -25.6 -55.1 -14.8C-50.5 -3.9 -38.5 3.9 -31.3 6.7C-24.1 9.4 -15.1 2.5 -11.9 1.7";

/** What marks an arm's medium: a drawing, how its line is drawn, and where it is set down. */
type Mark = {
  d: string;
  cap: "butt" | "round";
  width: number;
  /** Where a mark drawn around (0, 0) goes, and how large. One already drawn in place has none. */
  at?: string;
};

type Arm = {
  color: string;
  /** How far round the center the arm is turned. */
  turn: number;
  /** The mark as it is drawn finely, where the logo is large. */
  mark: Mark;
  /** The same mark made bolder and plainer, so it still shows where the logo is small. */
  bold: Mark;
};

// The marks inside an arm are the app's own medium icons, so the logo and the interface name each
// medium the same way. Each sits where its arm is widest, clear of the arm's edge.
const FILM_FRAME =
  "M-6.5 -7.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z";
const D_PAD = "M-3 -8.5h6v5.5h5.5v6h-5.5v5.5h-6v-5.5h-5.5v-6h5.5z";

/** The four arms: a frame of film (red), a D-pad (purple), an open book (yellow), a TV's antenna (blue). */
export const LOGO_ARMS: Arm[] = [
  {
    color: "#ff5a36",
    turn: 0,
    mark: {
      d: `${FILM_FRAME}M-4.5 -7.5v15M4.5 -7.5v15M-8.5 -2.5h4M-8.5 2.5h4M4.5 -2.5h4M4.5 2.5h4`,
      cap: "round",
      width: 1.9,
      at: "translate(-86 -74) scale(2.3)",
    },
    bold: {
      d: `${FILM_FRAME}M-3.5 -7.5v15M3.5 -7.5v15`,
      cap: "round",
      width: 3.1,
      at: "translate(-86 -74) scale(2.07)",
    },
  },
  {
    color: "#a04bff",
    turn: 90,
    mark: { d: D_PAD, cap: "round", width: 1.9, at: "translate(86 -76) scale(2.2)" },
    bold: { d: D_PAD, cap: "round", width: 3.1, at: "translate(86 -76) scale(1.98)" },
  },
  {
    color: "#ffb33c",
    turn: 180,
    mark: {
      d: "M0 -5.5C-2 -7 -5 -7.5 -8.5 -7v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V-7c-3.5-.5-6.5 0-8.5 1.5zM0 -5.5v13",
      cap: "round",
      width: 1.9,
      at: "translate(78 88) scale(2.3)",
    },
    bold: {
      d: "M0 -5C-2.5 -7 -5.5 -7.5 -8.5 -7v12.5c3-.5 6 0 8.5 2 2.5-2 5.5-2.5 8.5-2V-7c-3-.5-6 0-8.5 2zM0 -5v12.5",
      cap: "round",
      width: 3.1,
      at: "translate(76 88) scale(2.07)",
    },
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
      `<path d="${LOGO_ARM}" transform="rotate(${turn})" fill="${color}" fill-opacity=".14" stroke="${color}" stroke-width="7"/><path d="${mark.d}"${mark.at ? ` transform="${mark.at}"` : ""} fill="none" stroke="${color}" stroke-width="${mark.width}" stroke-linecap="${mark.cap}"/>`,
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-190 -190 380 380" stroke-linejoin="round" stroke-linecap="round">${arms}<circle r="12" fill="#fff"/></svg>`;
}
