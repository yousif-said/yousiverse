import type { Drawing } from "@yousiverse/api/drawings";
import type { ReactNode } from "react";

/*
 * The app's own drawn pictures. One style for all: flat shapes on a 64-unit square, a figure
 * from the shoulders up, cut by the circle of the avatar, on the same hue gradient as initials.
 * Each is a type from a genre (a detective, a knight), never a character anyone owns. They are
 * artwork, so their colors are their own, like a poster's.
 */

const INK = "#1c1b24";
const WHITE = "#f7f4ec";
const METAL = "#c3ccd5";
const METAL_DARK = "#8d99a6";
const GOLD = "#f0be45";
const SKIN = {
  light: "#f5d0b0",
  warm: "#e0a983",
  tan: "#b97a52",
  deep: "#7e4b2f",
} as const;

/** Hue, saturation, lightness: the colors that belong to one drawing. */
const hsl = (hue: number, saturation: number, lightness: number) =>
  `hsl(${hue} ${saturation}% ${lightness}%)`;

function Shoulders({ fill }: { fill: string }) {
  return <path d="M7 66C7 52 17 46.5 32 46.5S57 52 57 66Z" fill={fill} />;
}

function Neck({ fill }: { fill: string }) {
  return <rect x="27.5" y="35" width="9" height="14" rx="3" fill={fill} />;
}

function Head({ fill, ears = true }: { fill: string; ears?: boolean }) {
  return (
    <>
      {ears && (
        <>
          <circle cx="21.3" cy="31" r="2.4" fill={fill} />
          <circle cx="42.7" cy="31" r="2.4" fill={fill} />
        </>
      )}
      <ellipse cx="32" cy="30" rx="10.6" ry="11.6" fill={fill} />
    </>
  );
}

function Eyes({ fill = INK, y = 30.5 }: { fill?: string; y?: number }) {
  return (
    <>
      <circle cx="28" cy={y} r="1.5" fill={fill} />
      <circle cx="36" cy={y} r="1.5" fill={fill} />
    </>
  );
}

function Smile({ y = 35.5 }: { y?: number }) {
  return (
    <path
      d={`M29.2 ${y}q2.8 2.4 5.6 0`}
      fill="none"
      stroke={INK}
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  );
}

/** A person's head and shoulders, with whatever they wear drawn behind (`back`) and over (`children`). */
function Bust({
  skin,
  body,
  back,
  face = true,
  children,
}: {
  skin: string;
  body: string;
  back?: ReactNode;
  face?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      {back}
      <Neck fill={skin} />
      <Shoulders fill={body} />
      <Head fill={skin} />
      {face && (
        <>
          <Eyes />
          <Smile />
        </>
      )}
      {children}
    </>
  );
}

const ART: Record<Drawing, { label: string; hue: number; art: ReactNode }> = {
  detective: {
    label: "Detective",
    hue: 32,
    art: (
      <Bust skin={SKIN.warm} body="#b7884f">
        <path d="M22 46.5 32 58 27 46.5ZM42 46.5 32 58 37 46.5Z" fill="#8f6538" />
        <path d="M27 46.5 32 58 37 46.5Z" fill={WHITE} />
        <path d="M30.5 48h3l-1.5 7Z" fill="#7a2f2a" />
        <path d="M22.5 21.5C22.5 12.5 26.5 9 32 9s9.5 3.5 9.5 12.5Z" fill="#4a3a2c" />
        <path d="M28 10.6c2.5 2 5.5 2 8 0" fill="none" stroke="#2f241b" strokeWidth="1.2" />
        <rect x="22.5" y="17" width="19" height="3.4" fill="#2a211a" />
        <ellipse cx="32" cy="21.6" rx="16.5" ry="3.3" fill="#4a3a2c" />
      </Bust>
    ),
  },
  astronaut: {
    label: "Astronaut",
    hue: 218,
    art: (
      <>
        <Shoulders fill="#e8ecf1" />
        <rect x="21" y="42" width="22" height="6" rx="3" fill={METAL_DARK} />
        <rect x="44" y="50" width="6" height="6" rx="1.5" fill={hsl(218, 70, 52)} />
        <circle cx="32" cy="28" r="15.5" fill="#eef1f5" />
        <rect x="45.5" y="22" width="3.5" height="10" rx="1.5" fill={METAL_DARK} />
        <ellipse cx="32" cy="29" rx="11" ry="9.2" fill="#1d2944" />
        <ellipse cx="32" cy="29" rx="11" ry="9.2" fill="none" stroke={GOLD} strokeWidth="1.4" />
        <ellipse
          cx="27.5"
          cy="25.5"
          rx="3.4"
          ry="2"
          fill="#7a90bd"
          transform="rotate(-28 27.5 25.5)"
        />
        <circle cx="37" cy="33" r="1" fill="#7a90bd" />
      </>
    ),
  },
  wizard: {
    label: "Wizard",
    hue: 262,
    art: (
      <Bust skin={SKIN.light} body={hsl(262, 42, 36)} face={false}>
        <path
          d="M22.5 31c0 13 5 22 9.5 25.5 4.5-3.5 9.5-12.5 9.5-25.5-3 4-6 5.5-9.5 5.5s-6.5-1.5-9.5-5.5Z"
          fill="#ecebe6"
        />
        <path d="M27.5 36.2q4.5-2.6 9 0q-4.5 1.6-9 0Z" fill="#d9d6cf" />
        <Eyes y={29.5} />
        <path
          d="M17 22.5C24 20 40 20 47 22.5L39 17C37 10 37 5 29 1.5c2 5 .5 10-3.5 15.5Z"
          fill={hsl(262, 46, 28)}
        />
        <path
          d="m33 10.2 1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3Z"
          fill={GOLD}
        />
        <ellipse cx="32" cy="22.5" rx="16" ry="3" fill={hsl(262, 46, 24)} />
      </Bust>
    ),
  },
  knight: {
    label: "Knight",
    hue: 4,
    art: (
      <>
        <Shoulders fill={METAL_DARK} />
        <path
          d="M14 56c5-6 11-8.5 18-8.5s13 2.5 18 8.5"
          fill="none"
          stroke={METAL}
          strokeWidth="2.5"
        />
        <path d="M32 11c-1-5 4-9.5 10-8.5-3 1.5-5 4.5-5.5 8.5Z" fill={hsl(4, 72, 50)} />
        <path
          d="M20.5 34V24c0-8.5 5-13 11.5-13s11.5 4.5 11.5 13v10c0 6-5 9.5-11.5 9.5S20.5 40 20.5 34Z"
          fill={METAL}
        />
        <path d="M32 11v32.5" stroke={METAL_DARK} strokeWidth="1.3" />
        <rect x="23" y="25.5" width="18" height="3.4" rx="1.7" fill={INK} />
        <g fill={INK}>
          <circle cx="27" cy="34" r=".9" />
          <circle cx="27" cy="37" r=".9" />
          <circle cx="37" cy="34" r=".9" />
          <circle cx="37" cy="37" r=".9" />
        </g>
      </>
    ),
  },
  robot: {
    label: "Robot",
    hue: 188,
    art: (
      <>
        <Shoulders fill="#93a3aa" />
        <rect x="21" y="50" width="22" height="9" rx="2" fill="#6f8088" />
        <circle cx="26" cy="54.5" r="1.4" fill={hsl(130, 70, 55)} />
        <circle cx="31" cy="54.5" r="1.4" fill={GOLD} />
        <rect x="28.5" y="38" width="7" height="10" fill="#6f8088" />
        <path d="M32 16V9" stroke="#6f8088" strokeWidth="1.8" />
        <circle cx="32" cy="8" r="2.6" fill={hsl(4, 75, 55)} />
        <rect x="16.5" y="25" width="4" height="9" rx="1.5" fill="#6f8088" />
        <rect x="43.5" y="25" width="4" height="9" rx="1.5" fill="#6f8088" />
        <rect x="19.5" y="15.5" width="25" height="25" rx="5.5" fill="#d3dde1" />
        <circle cx="26.5" cy="26" r="4" fill={INK} />
        <circle cx="37.5" cy="26" r="4" fill={INK} />
        <circle cx="26.5" cy="26" r="2.3" fill={hsl(188, 95, 58)} />
        <circle cx="37.5" cy="26" r="2.3" fill={hsl(188, 95, 58)} />
        <rect x="25" y="33" width="14" height="4" rx="1.2" fill={INK} />
        <path d="M28.5 33v4M32 33v4M35.5 33v4" stroke="#d3dde1" strokeWidth="1" />
      </>
    ),
  },
  pirate: {
    label: "Pirate",
    hue: 12,
    art: (
      <Bust skin={SKIN.tan} body={hsl(354, 55, 38)} face={false}>
        <path d="M25 46.5 32 54l7-7.5" fill="none" stroke={WHITE} strokeWidth="2.5" />
        <circle cx="28" cy="30.5" r="1.5" fill={INK} />
        <path d="M21.5 24.5 42.5 33" stroke={INK} strokeWidth="1.1" />
        <circle cx="36" cy="30.5" r="3" fill={INK} />
        <path d="M29 36q3 2 6 0" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="42.8" cy="35.5" r="1.4" fill="none" stroke={GOLD} strokeWidth="1" />
        <path d="M22.5 19c1-6.5 5-9 9.5-9s8.5 2.5 9.5 9Z" fill={INK} />
        <path
          d="M12.5 22.5c6-9 13-10.5 19.5-10.5s13.5 1.5 19.5 10.5c-6-3-12.5-3.5-19.5-1.5-7-2-13.5-1.5-19.5 1.5Z"
          fill={INK}
        />
        <circle cx="32" cy="16" r="2.1" fill={WHITE} />
        <path d="M30.2 18.6h3.6" stroke={WHITE} strokeWidth="1" />
      </Bust>
    ),
  },
  cowboy: {
    label: "Cowboy",
    hue: 38,
    art: (
      <Bust skin={SKIN.warm} body={hsl(212, 34, 42)}>
        <path d="M23 45.5h18L32 54Z" fill={hsl(4, 70, 48)} />
        <path
          d="M23.5 22c0-8 1.5-12 4.5-12 1.8 0 2.8 1.6 4 1.6s2.2-1.6 4-1.6c3 0 4.5 4 4.5 12Z"
          fill="#8a5a2e"
        />
        <rect x="23.5" y="18" width="17" height="2.6" fill="#5a3a1d" />
        <path d="M10 18.5c3 5 10 6 22 6s19-1 22-6c-1 5.5-8 8-22 8s-21-2.5-22-8Z" fill="#8a5a2e" />
      </Bust>
    ),
  },
  samurai: {
    label: "Samurai",
    hue: 352,
    art: (
      <Bust skin={SKIN.light} body={hsl(352, 58, 38)}>
        <path
          d="M10 58c4-6 10-9 22-9s18 3 22 9"
          fill="none"
          stroke={hsl(352, 58, 28)}
          strokeWidth="2.2"
        />
        <path d="M24 46.5 32 56l8-9.5" fill={WHITE} />
        <path d="M27 46.5 32 53l5-6.5" fill={INK} />
        <path
          d="M21.4 28c0-9 4.5-13.6 10.6-13.6S42.6 19 42.6 28c-2.6-4.5-6-6.4-10.6-6.4S24 23.5 21.4 28Z"
          fill={INK}
        />
        <ellipse cx="32" cy="12.5" rx="3.2" ry="2.6" fill={INK} />
        <rect x="21.5" y="21.6" width="21" height="2.6" rx="1.3" fill={WHITE} />
        <path d="M42 22.5l6-2.5-3 4.5Z" fill={WHITE} />
      </Bust>
    ),
  },
  vampire: {
    label: "Vampire",
    hue: 340,
    art: (
      <Bust
        skin="#ece5ee"
        body={INK}
        face={false}
        back={
          <>
            <path d="M11 54 19 25l11 21Z" fill={hsl(348, 62, 32)} />
            <path d="M53 54 45 25 34 46Z" fill={hsl(348, 62, 32)} />
          </>
        }
      >
        <path d="M26 46.5 32 56l6-9.5Z" fill={WHITE} />
        <circle cx="32" cy="50" r="1.8" fill={hsl(350, 75, 50)} />
        <Eyes />
        <path
          d="M29.2 35.2q2.8 2 5.6 0"
          fill="none"
          stroke={INK}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path d="M29.8 36.2l.7 2 .7-1.6ZM34.2 36.2l-.7 2-.7-1.6Z" fill={WHITE} />
        <path
          d="M20.6 29C20 20 24.5 15 32 15s12 5 11.4 14c-2-5.5-5.5-8-11.4-3.5-5.9-4.5-9.4-2-11.4 3.5Z"
          fill={INK}
        />
      </Bust>
    ),
  },
  ghost: {
    label: "Ghost",
    hue: 248,
    art: (
      <>
        <path d="M15 66V31c0-12 7.5-20 17-20s17 8 17 20v35Z" fill="#f4f2fb" />
        <path d="M40 13.5c5 3 9 9 9 17.5v35h-6V31c0-7-1.2-12.5-3-17.5Z" fill="#dcd8f0" />
        <ellipse cx="27" cy="29" rx="2.5" ry="3.6" fill={INK} />
        <ellipse cx="37" cy="29" rx="2.5" ry="3.6" fill={INK} />
        <ellipse cx="32" cy="38" rx="2" ry="2.6" fill={INK} />
      </>
    ),
  },
  alien: {
    label: "Alien",
    hue: 142,
    art: (
      <>
        <Shoulders fill={hsl(272, 36, 44)} />
        <path d="M24 46.5 32 52l8-5.5" fill="none" stroke={hsl(188, 80, 62)} strokeWidth="2" />
        <Neck fill={hsl(118, 42, 56)} />
        <path d="M27 15 22.5 6.5M37 15l4.5-8.5" stroke={hsl(118, 42, 46)} strokeWidth="1.6" />
        <circle cx="22.5" cy="6.5" r="2" fill={hsl(118, 42, 56)} />
        <circle cx="41.5" cy="6.5" r="2" fill={hsl(118, 42, 56)} />
        <path
          d="M18.5 27c0-9.5 6-14.5 13.5-14.5S45.5 17.5 45.5 27c0 9-7 16-13.5 16S18.5 36 18.5 27Z"
          fill={hsl(118, 42, 58)}
        />
        <ellipse cx="26" cy="29" rx="4.6" ry="2.7" fill={INK} transform="rotate(28 26 29)" />
        <ellipse cx="38" cy="29" rx="4.6" ry="2.7" fill={INK} transform="rotate(-28 38 29)" />
        <circle cx="24.6" cy="28" r=".9" fill={WHITE} />
        <circle cx="36.6" cy="28" r=".9" fill={WHITE} />
        <path d="M30 37.5h4" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      </>
    ),
  },
  vigilante: {
    label: "Masked vigilante",
    hue: 210,
    art: (
      <Bust
        skin={SKIN.warm}
        body={hsl(252, 34, 34)}
        face={false}
        back={<path d="M9 66c1-10 5-17 12-20h22c7 3 11 10 12 20Z" fill="#2a2734" />}
      >
        <path
          d="m32 50.5 1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5Z"
          fill={GOLD}
        />
        <path
          d="M19.8 27.5c3-2.5 7-2.6 12.2.3 5.2-2.9 9.2-2.8 12.2-.3 0 4.5-3 6.5-7 5.8-2-.4-3.6-1.3-5.2-1.3s-3.2.9-5.2 1.3c-4 .7-7-1.3-7-5.8Z"
          fill={INK}
        />
        <ellipse cx="27.2" cy="29.6" rx="2" ry="1.3" fill={WHITE} />
        <ellipse cx="36.8" cy="29.6" rx="2" ry="1.3" fill={WHITE} />
        <Smile y={36} />
        <path
          d="M21 26c-.5-8 4-13 11-13s11.5 5 11 13c-2-3.5-5-5-6.5-4.5L35 18l-2 3.5-3-4-2 4.2c-3-.6-5 1-7 4.3Z"
          fill={INK}
        />
      </Bust>
    ),
  },
  explorer: {
    label: "Explorer",
    hue: 78,
    art: (
      <Bust skin={SKIN.tan} body="#a8925c">
        <path d="M23 46.5 32 53l9-6.5" fill="#d9c79a" />
        <rect x="21" y="53" width="7" height="6" rx="1" fill="#8f7a47" />
        <rect x="36" y="53" width="7" height="6" rx="1" fill="#8f7a47" />
        <path
          d="M29 34.6q3-1.4 6 0"
          fill="none"
          stroke="#4a3220"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M19.5 23.5c0-9 5.5-14 12.5-14s12.5 5 12.5 14Z" fill="#e3d3a2" />
        <rect x="19.5" y="20" width="25" height="2.8" fill="#8f7a47" />
        <ellipse cx="32" cy="23.6" rx="17" ry="3" fill="#d4c18c" />
      </Bust>
    ),
  },
  spy: {
    label: "Spy",
    hue: 198,
    art: (
      <Bust skin={SKIN.warm} body="#23262f" face={false}>
        <path d="M26 46.5 32 58l6-11.5Z" fill={WHITE} />
        <path d="M31 48h2l1 7-2 2.5-2-2.5Z" fill={hsl(198, 55, 30)} />
        <path d="M29.6 36.2h4.8" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
        <rect x="22.5" y="27" width="8" height="5" rx="2.2" fill={INK} />
        <rect x="33.5" y="27" width="8" height="5" rx="2.2" fill={INK} />
        <path d="M30.5 28.5h3" stroke={INK} strokeWidth="1.2" />
        <path d="M24 28.2h2.5" stroke="#5d6b80" strokeWidth=".9" strokeLinecap="round" />
        <path d="M35 28.2h2.5" stroke="#5d6b80" strokeWidth=".9" strokeLinecap="round" />
        <path
          d="M21 27c-.5-8 4.5-12 11-12s11.5 4 11 12c-1.5-3.5-4-5.5-9-5.5-4 0-6 1-8-1-1.5 1.5-3.5 3.5-5 6.5Z"
          fill="#3b2a1e"
        />
        <path d="M43 32.5c1.5 2 1.5 5-.5 7.5" fill="none" stroke="#3b2a1e" strokeWidth="1" />
      </Bust>
    ),
  },
  scientist: {
    label: "Scientist",
    hue: 168,
    art: (
      <Bust
        skin={SKIN.light}
        body={WHITE}
        back={
          <g fill="#dfe0e4">
            <circle cx="20" cy="22" r="6" />
            <circle cx="44" cy="22" r="6" />
            <circle cx="24" cy="15.5" r="5.5" />
            <circle cx="40" cy="15.5" r="5.5" />
            <circle cx="32" cy="13" r="6" />
          </g>
        }
      >
        <path d="M25 46.5 32 57l7-10.5Z" fill={hsl(168, 50, 40)} />
        <path d="M25 46.5 29 58M39 46.5 35 58" stroke="#c9c6bd" strokeWidth="1.2" />
        <rect x="44" y="52" width="4" height="7" rx="1" fill={hsl(168, 50, 40)} />
        <path d="M21.5 22.5h21" stroke={INK} strokeWidth="1.6" />
        <circle cx="27.5" cy="22" r="3.4" fill={hsl(168, 70, 70)} stroke={INK} strokeWidth="1.4" />
        <circle cx="36.5" cy="22" r="3.4" fill={hsl(168, 70, 70)} stroke={INK} strokeWidth="1.4" />
      </Bust>
    ),
  },
  dragon: {
    label: "Dragon",
    hue: 122,
    art: (
      <>
        <Shoulders fill={hsl(152, 44, 36)} />
        <path d="M24 46.5c2 4 4.5 8 8 12 3.5-4 6-8 8-12Z" fill={hsl(52, 70, 70)} />
        <rect x="26.5" y="35" width="11" height="14" rx="4" fill={hsl(152, 44, 40)} />
        <path
          d="M24 17C20 12 18.5 7 19.5 2.5c2 4.5 5 7.5 8.5 9.5ZM40 17c4-5 5.5-10 4.5-14.5-2 4.5-5 7.5-8.5 9.5Z"
          fill="#efe6cf"
        />
        <path d="M28 13l4-4.5 4 4.5Z" fill={hsl(152, 44, 30)} />
        <ellipse cx="32" cy="26" rx="12" ry="11.5" fill={hsl(152, 44, 44)} />
        <ellipse cx="32" cy="35" rx="9" ry="7" fill={hsl(152, 40, 52)} />
        <circle cx="28.6" cy="34" r="1.1" fill={INK} />
        <circle cx="35.4" cy="34" r="1.1" fill={INK} />
        <path
          d="M27 38.5q5 2.2 10 0"
          fill="none"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <ellipse cx="26.5" cy="24.5" rx="2.6" ry="2.2" fill={GOLD} />
        <ellipse cx="37.5" cy="24.5" rx="2.6" ry="2.2" fill={GOLD} />
        <rect x="26" y="22.6" width="1" height="3.8" rx=".5" fill={INK} />
        <rect x="37" y="22.6" width="1" height="3.8" rx=".5" fill={INK} />
      </>
    ),
  },
  android: {
    label: "Android",
    hue: 182,
    art: (
      <Bust skin={SKIN.light} body="#e9eef0" face={false}>
        <path d="M24 46.5h16l-8 6Z" fill={hsl(182, 70, 45)} />
        <path d="M32 18.4c6.2 0 10.6 4.7 10.6 11.6S38 41.6 32 41.6Z" fill="#d1dade" />
        <path d="M32 18.4v23.2" stroke="#8fa0a8" strokeWidth=".9" />
        <path d="M35 37.5h4.5v-3M36 24.5h4" stroke="#8fa0a8" strokeWidth=".8" fill="none" />
        <circle cx="28" cy="30.5" r="1.5" fill={INK} />
        <circle cx="36" cy="30.5" r="2.4" fill={INK} />
        <circle cx="36" cy="30.5" r="1.3" fill={hsl(182, 95, 58)} />
        <path
          d="M29.2 35.8q1.4 1.2 2.8 1.2"
          fill="none"
          stroke={INK}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path d="M21.4 28c0-8 4.3-12 10.6-12v5.5c-4 0-7.5 2-10.6 6.5Z" fill="#2d2a35" />
      </Bust>
    ),
  },
  witch: {
    label: "Witch",
    hue: 290,
    art: (
      <Bust
        skin={SKIN.light}
        body={hsl(285, 34, 26)}
        back={
          <path
            d="M20 22c-4 9-5 18-3 27h8c-2-8-2-16 1-24ZM44 22c4 9 5 18 3 27h-8c2-8 2-16-1-24Z"
            fill={hsl(16, 72, 50)}
          />
        }
      >
        <path
          d="M21 26c1-4 4-6.5 7-7h8c3 .5 6 3 7 7-4-2-7.5-2.5-11-2.5S25 24 21 26Z"
          fill={hsl(16, 72, 50)}
        />
        <path d="M22 22 31 3c1 0 2 1 2.5 2.5L42 22Z" fill={hsl(285, 36, 20)} />
        <path d="M31.5 3c3 0 6.5 1.5 8.5 5-2.5-1.5-5-2-7-1.5Z" fill={hsl(285, 36, 20)} />
        <rect x="24" y="17.5" width="16" height="2.8" fill={hsl(140, 50, 45)} />
        <ellipse cx="32" cy="22.3" rx="19" ry="3.3" fill={hsl(285, 36, 18)} />
      </Bust>
    ),
  },
  pilot: {
    label: "Pilot",
    hue: 24,
    art: (
      <Bust skin={SKIN.warm} body="#7a4c2b">
        <path d="M12 60c3-8 9-13.5 20-13.5S49 52 52 60c-5-4-12-6-20-6s-15 2-20 6Z" fill="#efe3c8" />
        <path d="M26 46.5c3 2 9 2 12 0l6 14c-3-3-6-5-9-6Z" fill={WHITE} />
        <path
          d="M20.3 34c-.8-11 4-17.5 11.7-17.5S44.5 23 43.7 34L41 36.5c0-6.5-2.5-12-9-12s-9 5.5-9 12Z"
          fill="#6b4426"
        />
        <path d="M21.5 23h21" stroke="#4d2f19" strokeWidth="1.6" />
        <circle cx="27.3" cy="22.6" r="3.6" fill="#9fd3e8" stroke="#c5a25a" strokeWidth="1.5" />
        <circle cx="36.7" cy="22.6" r="3.6" fill="#9fd3e8" stroke="#c5a25a" strokeWidth="1.5" />
      </Bust>
    ),
  },
  ninja: {
    label: "Ninja",
    hue: 232,
    art: (
      <>
        <Shoulders fill="#232637" />
        <path d="M27 46.5 32 52l5-5.5" fill="none" stroke="#3a3e56" strokeWidth="1.6" />
        <rect x="26.5" y="35" width="11" height="14" rx="3" fill="#232637" />
        <path
          d="M43 24c4 0 8-1.5 10.5-4-1 3.5-3.5 6-7 7 3 .5 5 2 6 4-3-1-6.5-1.5-9.5-2Z"
          fill={hsl(4, 70, 50)}
        />
        <ellipse cx="32" cy="29.5" rx="11.6" ry="12.6" fill="#232637" />
        <rect x="22.5" y="26" width="19" height="7.4" rx="3.7" fill={SKIN.warm} />
        <path
          d="M25.8 29.2l3.6 1M38.2 29.2l-3.6 1"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="28" cy="30.6" r="1.4" fill={INK} />
        <circle cx="36" cy="30.6" r="1.4" fill={INK} />
        <rect x="21" y="22" width="22" height="2.6" rx="1.3" fill={hsl(4, 70, 50)} />
      </>
    ),
  },
  mermaid: {
    label: "Mermaid",
    hue: 176,
    art: (
      <Bust
        skin={SKIN.tan}
        body={hsl(176, 52, 38)}
        back={
          <path
            d="M19 26c-3 9-2 18 1 26 2-1 4-1 6 0-2-7-2-14 0-21ZM45 26c3 9 2 18-1 26-2-1-4-1-6 0 2-7 2-14 0-21Z"
            fill={hsl(352, 66, 56)}
          />
        }
      >
        <g fill="none" stroke={hsl(176, 52, 52)} strokeWidth="1.2">
          <path d="M16 58q3 3 6 0q3 3 6 0q3 3 6 0q3 3 6 0q3 3 6 0" />
          <path d="M19 53q3 3 6 0M39 53q3 3 6 0" />
        </g>
        <g fill={WHITE}>
          <circle cx="26" cy="47.5" r="1.2" />
          <circle cx="29" cy="48.8" r="1.2" />
          <circle cx="32" cy="49.3" r="1.2" />
          <circle cx="35" cy="48.8" r="1.2" />
          <circle cx="38" cy="47.5" r="1.2" />
        </g>
        <path
          d="M20.5 30c-.5-9 4.5-14.5 11.5-14.5S44 21 43.5 30c-3-4-6-7-11.5-7.5-3 3-7 6-11.5 7.5Z"
          fill={hsl(352, 66, 56)}
        />
        <path d="M37.5 19.5l2.5-2.5 2.5 2.5-2.5 2Z" fill="#f6c6b8" />
        <circle cx="40" cy="19.4" r="1" fill="#e48b7a" />
      </Bust>
    ),
  },
  zombie: {
    label: "Zombie",
    hue: 96,
    art: (
      <Bust skin={hsl(96, 24, 60)} body="#5f6f86" face={false}>
        <path d="M23 46.5 26 51l3-3 3 4 3-4 3 3 3-4.5Z" fill={hsl(96, 24, 60)} />
        <path d="M18 60l3-4 2 4M44 58l2 4 2-5" fill="none" stroke="#45526a" strokeWidth="1.4" />
        <circle cx="27.6" cy="30" r="2.8" fill={WHITE} />
        <circle cx="28" cy="30.4" r="1.2" fill={INK} />
        <circle cx="36.2" cy="30.8" r="1.4" fill={INK} />
        <path d="M28.5 36.2h7" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        <path d="M30.5 36.2v1.6M33.4 36.2v1.6" stroke={WHITE} strokeWidth="1" />
        <path d="M24 23.5l9 2.5" stroke="#6d4f45" strokeWidth="1" />
        <path
          d="M25.5 22.5l-.5 2.4M28.5 23.3l-.5 2.4M31.5 24.1l-.5 2.4"
          stroke="#6d4f45"
          strokeWidth=".9"
        />
        <path
          d="M21.5 25c0-6 4-10 9.5-10.5L30 18l3.5-3.6 1 3.2 3-2.3-.2 3.4c3 1.3 5 4 5.2 6.8-3-3-6.5-4-10.5-4-4.5 0-8 1-10.5 4Z"
          fill="#3e3a33"
        />
      </Bust>
    ),
  },
  monarch: {
    label: "Monarch",
    hue: 46,
    art: (
      <Bust
        skin={SKIN.deep}
        body={hsl(352, 62, 40)}
        back={<path d="M20.5 30c0-10 5-14 11.5-14s11.5 4 11.5 14Z" fill="#2c1d14" />}
      >
        <path
          d="M12 58c4-7 11-10.5 20-10.5S48 51 52 58c-4-2.5-8-3.5-11-3.5h-18c-3 0-7 1-11 3.5Z"
          fill={WHITE}
        />
        <g fill={INK}>
          <circle cx="20" cy="54.5" r=".9" />
          <circle cx="28" cy="51.5" r=".9" />
          <circle cx="36" cy="51.5" r=".9" />
          <circle cx="44" cy="54.5" r=".9" />
        </g>
        <path d="M21.5 20.5v-9l5.4 4.5L32 8.5l5.1 7.5 5.4-4.5v9Z" fill={GOLD} />
        <circle cx="32" cy="17" r="1.6" fill={hsl(352, 75, 50)} />
        <circle cx="25.5" cy="18" r="1.1" fill={hsl(212, 70, 50)} />
        <circle cx="38.5" cy="18" r="1.1" fill={hsl(212, 70, 50)} />
      </Bust>
    ),
  },
  raider: {
    label: "Norse raider",
    hue: 20,
    art: (
      <Bust skin={SKIN.light} body="#7a5a3e" face={false}>
        <path
          d="M12 58c4-7 11-11 20-11s16 4 20 11c-3-2-6-3-8-3-2 2-5 2-6 0-2 2-4 2-6 0-2 2-4 2-6 0-1 2-4 2-6 0-2 0-5 1-8 3Z"
          fill="#a98157"
        />
        <path
          d="M22.5 31.5c0 11 4.5 19 9.5 21 5-2 9.5-10 9.5-21-2.5 3-5 4-9.5 4s-7-1-9.5-4Z"
          fill={hsl(22, 78, 50)}
        />
        <path d="M30 41v9M34 41v9" stroke={hsl(22, 78, 38)} strokeWidth="1" />
        <Eyes y={29.5} />
        <path
          d="M22 18.5C16.5 17.5 13 12 13.5 5.5c2.5 4.5 6 7 10.5 8Z M42 18.5c5.5-1 9-6.5 8.5-13-2.5 4.5-6 7-10.5 8Z"
          fill="#efe6cf"
        />
        <path d="M20.5 26c0-9 5-13.5 11.5-13.5S43.5 17 43.5 26Z" fill={METAL} />
        <rect x="20.5" y="22.5" width="23" height="3.4" fill={METAL_DARK} />
        <rect x="30.6" y="22.5" width="2.8" height="11" rx="1.2" fill={METAL_DARK} />
      </Bust>
    ),
  },
  elf: {
    label: "Elf",
    hue: 108,
    art: (
      <Bust
        skin={SKIN.light}
        body={hsl(128, 38, 32)}
        back={
          <>
            <path
              d="M20 26c-2.5 9-2.5 18 0 25h6c-2-7-2-15 0-23ZM44 26c2.5 9 2.5 18 0 25h-6c2-7 2-15 0-23Z"
              fill="#ead27e"
            />
            <path d="M22.5 31 12.5 22l8.5 13ZM41.5 31l10-9-8.5 13Z" fill={SKIN.light} />
          </>
        }
      >
        <path d="M28 48.5l4 4 4-4-4-3Z" fill={GOLD} />
        <path
          d="M20.8 28.5c-.3-8.5 4.5-13 11.2-13s11.5 4.5 11.2 13c-2.5-3-5.5-6.5-11.2-6.5s-8.7 3.5-11.2 6.5Z"
          fill="#ead27e"
        />
        <path d="M21.5 23.6c6.5-2.5 14.5-2.5 21 0" fill="none" stroke={METAL} strokeWidth="1.3" />
        <path d="M32 20.6l1.6 1.8-1.6 1.8-1.6-1.8Z" fill={hsl(140, 70, 45)} />
      </Bust>
    ),
  },
  werewolf: {
    label: "Werewolf",
    hue: 28,
    art: (
      <>
        <Shoulders fill={hsl(4, 55, 40)} />
        <path d="M17 51h30M15 57h34M25 47v17M39 47v17" stroke={hsl(4, 55, 30)} strokeWidth="1.6" />
        <rect x="26.5" y="35" width="11" height="14" rx="3" fill="#6e5e52" />
        <path d="M20 22 19.5 8l9 9ZM44 22l.5-14-9 9Z" fill="#6e5e52" />
        <path d="M21.5 19.5 21.3 12l4.5 4.6ZM42.5 19.5l.2-7.5-4.5 4.6Z" fill="#c99f8e" />
        <path
          d="M18.5 30c0-9 6-14 13.5-14s13.5 5 13.5 14l3 3-3.5 1 1.5 3-4-.5c-2 3.5-5.5 5.5-10.5 5.5s-8.5-2-10.5-5.5l-4 .5 1.5-3-3.5-1Z"
          fill="#7d6b5e"
        />
        <ellipse cx="32" cy="35.5" rx="6.8" ry="5.4" fill="#cdbba8" />
        <ellipse cx="32" cy="32.6" rx="2.6" ry="1.8" fill={INK} />
        <path
          d="M29 37.8q3 1.8 6 0"
          fill="none"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M24.5 26.5l4.5 1.6M39.5 26.5 35 28.1"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="27.5" cy="29.2" r="1.6" fill={GOLD} />
        <circle cx="36.5" cy="29.2" r="1.6" fill={GOLD} />
      </>
    ),
  },
  mummy: {
    label: "Mummy",
    hue: 44,
    art: (
      <>
        <Shoulders fill="#ddd3b6" />
        <path
          d="M10 58l18-8M14 63l24-12M36 64l18-10M30 50l20 6"
          stroke="#bfb291"
          strokeWidth="1.4"
        />
        <rect x="27.5" y="35" width="9" height="14" rx="3" fill="#e6dcc1" />
        <ellipse cx="32" cy="30" rx="11" ry="12" fill="#e9e0c6" />
        <path
          d="M21.5 23.5c6-2 14-4 21-3M21 36.5l21.5-3M22.5 40l15-1.5M24 19c4-2 10-3 15-1"
          stroke="#c4b896"
          strokeWidth="1.4"
          fill="none"
        />
        <path d="M21.2 26.6c7-1.6 14.5-1.6 21.6-.4l-.4 5.4c-7-.8-14-.8-20.8.6Z" fill={INK} />
        <circle cx="27.4" cy="29" r="1.5" fill={GOLD} />
        <circle cx="36.6" cy="28.8" r="1.5" fill={GOLD} />
        <path
          d="M40 41c2 2 4 5 4 8"
          stroke="#e9e0c6"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  diver: {
    label: "Deep-sea diver",
    hue: 194,
    art: (
      <>
        <Shoulders fill="#8b8f8a" />
        <path d="M14 52c5-5 11-7 18-7s13 2 18 7v6H14Z" fill="#b88536" />
        <g fill="#7d5a22">
          <circle cx="19" cy="53.5" r="1.1" />
          <circle cx="27" cy="50" r="1.1" />
          <circle cx="37" cy="50" r="1.1" />
          <circle cx="45" cy="53.5" r="1.1" />
        </g>
        <circle cx="32" cy="29" r="16" fill="#cd9440" />
        <circle cx="32" cy="29" r="16" fill="none" stroke="#a8742a" strokeWidth="1.2" />
        <circle cx="32" cy="30" r="9.4" fill="#e2b25c" />
        <circle cx="32" cy="30" r="7.6" fill="#1f4858" />
        <path d="M32 22.4v15.2M24.4 30h15.2" stroke="#e2b25c" strokeWidth="1.3" />
        <ellipse
          cx="28.8"
          cy="26.8"
          rx="2"
          ry="1.2"
          fill="#7fb4c4"
          transform="rotate(-35 28.8 26.8)"
        />
        <circle cx="18.6" cy="27" r="3" fill="#1f4858" stroke="#e2b25c" strokeWidth="1.2" />
        <circle cx="45.4" cy="27" r="3" fill="#1f4858" stroke="#e2b25c" strokeWidth="1.2" />
      </>
    ),
  },
  player: {
    label: "Player",
    hue: 282,
    art: (
      <Bust skin={SKIN.deep} body={hsl(282, 50, 42)}>
        <path
          d="M25 46.5c1 3 4 5 7 5s6-2 7-5"
          fill="none"
          stroke={hsl(282, 50, 30)}
          strokeWidth="2"
        />
        <path d="M29 50v6M35 50v6" stroke={WHITE} strokeWidth="1.2" strokeLinecap="round" />
        <path
          d="M21.4 27c0-7.5 4.5-11.5 10.6-11.5S42.6 19.5 42.6 27c-3-3-6.5-4.5-10.6-4.5S24.4 24 21.4 27Z"
          fill={INK}
        />
        <path
          d="M19.5 30c0-11 5.5-17 12.5-17s12.5 6 12.5 17"
          fill="none"
          stroke="#2b2836"
          strokeWidth="2.4"
        />
        <rect x="16.4" y="26" width="6" height="10" rx="3" fill={hsl(282, 72, 62)} />
        <rect x="41.6" y="26" width="6" height="10" rx="3" fill={hsl(282, 72, 62)} />
        <path
          d="M19.5 35c0 3.5 3 5 7 5"
          fill="none"
          stroke="#2b2836"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="27" cy="40" r="1.3" fill="#2b2836" />
      </Bust>
    ),
  },
  bookworm: {
    label: "Bookworm",
    hue: 52,
    art: (
      <Bust
        skin={SKIN.warm}
        body={hsl(42, 64, 44)}
        back={<circle cx="32" cy="14" r="5.5" fill="#5a3a24" />}
      >
        <path d="M26 46.5l6 5 6-5" fill={WHITE} />
        <g fill={hsl(42, 64, 34)}>
          <circle cx="32" cy="55" r="1" />
          <circle cx="32" cy="60" r="1" />
        </g>
        <path
          d="M21.2 28.5C21 20.5 25.5 17 32 17s11 3.5 10.8 11.5c-1.5-3-4-5-6.8-5.5-1.5 1.5-5 2.5-7.5 2-3 0-5.5 1-7.3 3.5Z"
          fill="#5a3a24"
        />
        <circle cx="27.6" cy="30.5" r="4.2" fill="none" stroke={INK} strokeWidth="1.4" />
        <circle cx="36.4" cy="30.5" r="4.2" fill="none" stroke={INK} strokeWidth="1.4" />
        <path d="M31.8 30.2q.2-.8.4 0" stroke={INK} strokeWidth="1.4" fill="none" />
      </Bust>
    ),
  },
};

/** What a drawing is called, for the picker and for screen readers there. */
export function drawingLabel(drawing: Drawing): string {
  return ART[drawing].label;
}

/** The hue of the gradient a drawing sits on. */
export function drawingHue(drawing: Drawing): number {
  return ART[drawing].hue;
}

/** One of the app's drawings, filling its box. Decorative: whoever it stands for is named beside it. */
export function DrawnAvatar({ drawing }: { drawing: Drawing }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {ART[drawing].art}
    </svg>
  );
}
