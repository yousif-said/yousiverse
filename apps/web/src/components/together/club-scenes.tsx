import { CLUB_SCENES, type ClubScene } from "@yousiverse/api/drawings";
import type { ReactNode } from "react";

export const CLUB_SCENE_LABELS: Record<ClubScene, string> = {
  "cinema-night": "Cinema Night",
  "couch-watch": "Couch Watch Party",
  "arcade-squad": "Co-Op Arcade",
  "book-nook": "Fireside Book Club",
  "campfire-tales": "Campfire Tales",
  "starship-crew": "Starship Crew",
  "all-worlds": "All Four Worlds",
  "cafe-table": "Midnight Diner",
};

export function isClubScene(value: string): value is ClubScene {
  return (CLUB_SCENES as readonly string[]).includes(value);
}

function Person({
  x,
  y,
  scale = 1,
  fill = "#121218",
}: {
  x: number;
  y: number;
  scale?: number;
  fill?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={fill}>
      <circle cx="0" cy="-14" r="7.5" />
      <path d="M-12 10 C-12 -2 -7 -6 0 -6 C7 -6 12 -2 12 10 Z" />
    </g>
  );
}

function Stars() {
  return (
    <g fill="#f4f1ea">
      <circle cx="28" cy="20" r="1.1" opacity="0.65" />
      <circle cx="64" cy="14" r="0.9" opacity="0.45" />
      <circle cx="104" cy="28" r="1.3" opacity="0.7" />
      <circle cx="152" cy="12" r="0.9" opacity="0.5" />
      <circle cx="206" cy="20" r="1.2" opacity="0.65" />
      <circle cx="252" cy="14" r="0.8" opacity="0.4" />
      <circle cx="294" cy="26" r="1.4" opacity="0.75" />
      <circle cx="332" cy="16" r="1" opacity="0.55" />
      <circle cx="48" cy="42" r="0.8" opacity="0.35" />
      <circle cx="316" cy="42" r="0.8" opacity="0.35" />
    </g>
  );
}

const SCENES: Record<ClubScene, ReactNode> = {
  "cinema-night": (
    <>
      <defs>
        <linearGradient id="cs-cin-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1b1218" />
          <stop offset="100%" stopColor="#0f0b0e" />
        </linearGradient>
        <radialGradient id="cs-cin-glow" cx="50%" cy="28%" r="48%">
          <stop offset="0%" stopColor="var(--movie)" stopOpacity="0.48" />
          <stop offset="65%" stopColor="var(--movie)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--movie)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cs-cin-beam" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#fff6ee" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--movie)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-cin-bg)" />
      <rect width="360" height="120" fill="url(#cs-cin-glow)" />
      <path d="M52 14 Q180 4 308 14 L302 64 Q180 56 58 64 Z" fill="#2a1b22" opacity="0.9" />
      <path d="M58 18 Q180 9 302 18 L297 58 Q180 50 63 58 Z" fill="var(--movie)" opacity="0.24" />
      <path d="M74 18 Q180 12 286 18 L282 54 Q180 48 78 54 Z" fill="#f7dfd8" opacity="0.18" />
      <polygon points="180,6 30,120 330,120" fill="url(#cs-cin-beam)" />
      <g fill="#2b1920">
        <path d="M0 104 Q18 90 36 104 V120 H0 Z" />
        <rect x="44" y="88" width="46" height="32" rx="10" />
        <rect x="108" y="84" width="46" height="36" rx="10" />
        <rect x="166" y="86" width="46" height="34" rx="10" />
        <rect x="224" y="84" width="46" height="36" rx="10" />
        <rect x="282" y="88" width="46" height="32" rx="10" />
      </g>
      <Person x={128} y={96} scale={1.1} fill="#140d11" />
      <Person x={178} y={92} scale={1.18} fill="#140d11" />
      <Person x={228} y={96} scale={1.08} fill="#140d11" />
      <Person x={278} y={100} scale={1.02} fill="#140d11" />
      <g transform="translate(198 92)">
        <polygon points="0,0 14,0 12,14 2,14" fill="var(--book)" opacity="0.88" />
        <circle cx="4" cy="-1" r="2.6" fill="#fff4d6" />
        <circle cx="9" cy="-2" r="2.8" fill="#fff4d6" />
        <circle cx="11" cy="0" r="2.3" fill="#fff4d6" />
      </g>
      <g fill="#ffe8df" opacity="0.55">
        <circle cx="136" cy="34" r="1.2" />
        <circle cx="222" cy="40" r="1" />
        <circle cx="164" cy="48" r="0.9" />
        <circle cx="204" cy="24" r="1.1" />
      </g>
      <rect y="106" width="360" height="14" fill="#0d090c" opacity="0.55" />
    </>
  ),

  "couch-watch": (
    <>
      <defs>
        <linearGradient id="cs-tv-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#101a28" />
          <stop offset="100%" stopColor="#0c1118" />
        </linearGradient>
        <radialGradient id="cs-tv-glow" cx="50%" cy="32%" r="45%">
          <stop offset="0%" stopColor="var(--tv)" stopOpacity="0.48" />
          <stop offset="70%" stopColor="var(--tv)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--tv)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cs-tv-lamp" cx="15%" cy="46%" r="22%">
          <stop offset="0%" stopColor="var(--book)" stopOpacity="0.38" />
          <stop offset="100%" stopColor="var(--book)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-tv-bg)" />
      <rect width="360" height="120" fill="url(#cs-tv-glow)" />
      <rect width="360" height="120" fill="url(#cs-tv-lamp)" />
      <g opacity="0.8">
        <rect
          x="278"
          y="16"
          width="54"
          height="54"
          rx="6"
          fill="#0b1320"
          stroke="#2c4466"
          strokeWidth="2"
        />
        <circle cx="312" cy="30" r="6" fill="#f4f1ea" opacity="0.8" />
        <circle cx="292" cy="28" r="1.2" fill="#f4f1ea" opacity="0.7" />
        <circle cx="298" cy="44" r="1" fill="#f4f1ea" opacity="0.55" />
        <circle cx="322" cy="52" r="1" fill="#f4f1ea" opacity="0.5" />
        <line x1="305" y1="16" x2="305" y2="70" stroke="#2c4466" strokeWidth="1.5" />
        <line x1="278" y1="43" x2="332" y2="43" stroke="#2c4466" strokeWidth="1.5" />
      </g>
      <rect
        x="108"
        y="14"
        width="144"
        height="54"
        rx="6"
        fill="#18283e"
        stroke="var(--tv)"
        strokeWidth="2"
      />
      <rect x="114" y="20" width="132" height="42" rx="3" fill="var(--tv)" opacity="0.28" />
      <path
        d="M126 52 Q158 30 192 44 T236 32"
        fill="none"
        stroke="#dbeeff"
        strokeWidth="2"
        opacity="0.45"
      />
      <rect x="166" y="68" width="28" height="4" rx="2" fill="#2c4466" />
      <g transform="translate(52 46)">
        <line x1="0" y1="14" x2="0" y2="54" stroke="#3a332a" strokeWidth="2.5" />
        <polygon points="-14,14 14,14 9,0 -9,0" fill="var(--book)" opacity="0.85" />
      </g>
      <rect x="86" y="74" width="188" height="40" rx="14" fill="#1e2d44" />
      <rect x="78" y="88" width="20" height="28" rx="7" fill="#162235" />
      <rect x="262" y="88" width="20" height="28" rx="7" fill="#162235" />
      <Person x={134} y={84} scale={1.12} fill="#0e1622" />
      <Person x={180} y={80} scale={1.18} fill="#0e1622" />
      <Person x={226} y={85} scale={1.1} fill="#0e1622" />
      <rect x="112" y="102" width="136" height="10" rx="4" fill="#263852" />
      <rect x="170" y="96" width="20" height="8" rx="2" fill="#f4f1ea" opacity="0.7" />
      <rect y="110" width="360" height="10" fill="#090d14" opacity="0.65" />
    </>
  ),

  "arcade-squad": (
    <>
      <defs>
        <linearGradient id="cs-arc-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#191229" />
          <stop offset="100%" stopColor="#0f0b18" />
        </linearGradient>
        <radialGradient id="cs-arc-glow" cx="50%" cy="38%" r="52%">
          <stop offset="0%" stopColor="var(--game)" stopOpacity="0.46" />
          <stop offset="68%" stopColor="var(--tv)" stopOpacity="0.12" />
          <stop offset="100%" stopColor="var(--game)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-arc-bg)" />
      <rect width="360" height="120" fill="url(#cs-arc-glow)" />
      <g stroke="var(--game)" strokeOpacity="0.18" strokeWidth="1">
        <line x1="0" y1="98" x2="360" y2="98" />
        <line x1="0" y1="108" x2="360" y2="108" />
        <line x1="60" y1="90" x2="0" y2="120" />
        <line x1="120" y1="90" x2="90" y2="120" />
        <line x1="180" y1="90" x2="180" y2="120" />
        <line x1="240" y1="90" x2="270" y2="120" />
        <line x1="300" y1="90" x2="360" y2="120" />
      </g>
      <g transform="translate(36 14)">
        <rect width="58" height="84" rx="6" fill="#23193b" stroke="var(--game)" strokeWidth="1.8" />
        <rect x="8" y="8" width="42" height="12" rx="2" fill="var(--tv)" opacity="0.7" />
        <rect x="8" y="26" width="42" height="30" rx="3" fill="var(--game)" opacity="0.34" />
        <rect x="16" y="34" width="8" height="8" fill="#f4f1ea" opacity="0.75" />
        <rect x="34" y="40" width="8" height="8" fill="var(--book)" opacity="0.85" />
        <rect x="6" y="60" width="46" height="8" rx="2" fill="#322354" />
      </g>
      <g transform="translate(266 14)">
        <rect width="58" height="84" rx="6" fill="#23193b" stroke="var(--tv)" strokeWidth="1.8" />
        <rect x="8" y="8" width="42" height="12" rx="2" fill="var(--movie)" opacity="0.7" />
        <rect x="8" y="26" width="42" height="30" rx="3" fill="var(--tv)" opacity="0.34" />
        <circle cx="29" cy="41" r="8" fill="none" stroke="#f4f1ea" strokeWidth="2" opacity="0.7" />
        <rect x="6" y="60" width="46" height="8" rx="2" fill="#322354" />
      </g>
      <g transform="translate(150 18)" fill="var(--game)">
        <path
          d="M12 10 C15 7 22 8 25 9 H35 C38 8 45 7 48 10 C54 16 58 31 56 38 C54 44 47 44 43 38 L38 30 H22 L17 38 C13 44 6 44 4 38 C2 31 6 16 12 10 Z"
          opacity="0.28"
        />
        <circle cx="22" cy="18" r="2.2" fill="#f4f1ea" opacity="0.7" />
        <circle cx="38" cy="16" r="2" fill="var(--book)" opacity="0.85" />
        <circle cx="42" cy="20" r="2" fill="var(--movie)" opacity="0.85" />
      </g>
      <Person x={126} y={96} scale={1.14} fill="#110b1c" />
      <Person x={180} y={90} scale={1.22} fill="#110b1c" />
      <Person x={234} y={96} scale={1.14} fill="#110b1c" />
      <g fill="var(--book)">
        <rect x="116" y="26" width="4" height="4" rx="1" opacity="0.75" />
        <rect x="240" y="34" width="4" height="4" rx="1" opacity="0.75" />
        <rect x="188" y="10" width="3" height="3" rx="0.5" fill="#f4f1ea" opacity="0.8" />
      </g>
    </>
  ),

  "book-nook": (
    <>
      <defs>
        <linearGradient id="cs-bk-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#221a10" />
          <stop offset="100%" stopColor="#120d08" />
        </linearGradient>
        <radialGradient id="cs-bk-glow" cx="50%" cy="40%" r="48%">
          <stop offset="0%" stopColor="var(--book)" stopOpacity="0.46" />
          <stop offset="68%" stopColor="var(--book)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--book)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-bk-bg)" />
      <rect width="360" height="120" fill="url(#cs-bk-glow)" />
      <g opacity="0.42">
        <rect x="20" y="10" width="76" height="96" rx="4" fill="#2c2114" />
        <rect x="26" y="20" width="10" height="22" rx="1" fill="var(--movie)" />
        <rect x="38" y="22" width="8" height="20" rx="1" fill="var(--book)" />
        <rect x="48" y="18" width="11" height="24" rx="1" fill="var(--tv)" />
        <rect x="61" y="23" width="9" height="19" rx="1" fill="#e5d5b7" />
        <rect x="72" y="19" width="12" height="23" rx="1" fill="var(--game)" />
        <line x1="20" y1="44" x2="96" y2="44" stroke="#42321e" strokeWidth="3" />
        <rect x="28" y="54" width="11" height="20" rx="1" fill="var(--book)" />
        <rect x="41" y="52" width="9" height="22" rx="1" fill="#d9cbb0" />
        <rect x="52" y="56" width="12" height="18" rx="1" fill="var(--movie)" />
        <rect x="66" y="51" width="10" height="23" rx="1" fill="var(--tv)" />
        <line x1="20" y1="76" x2="96" y2="76" stroke="#42321e" strokeWidth="3" />
      </g>
      <g opacity="0.42" transform="translate(244 0)">
        <rect x="20" y="10" width="76" height="96" rx="4" fill="#2c2114" />
        <rect x="28" y="20" width="11" height="22" rx="1" fill="var(--tv)" />
        <rect x="41" y="18" width="9" height="24" rx="1" fill="var(--book)" />
        <rect x="52" y="23" width="12" height="19" rx="1" fill="var(--game)" />
        <rect x="66" y="19" width="10" height="23" rx="1" fill="var(--movie)" />
        <line x1="20" y1="44" x2="96" y2="44" stroke="#42321e" strokeWidth="3" />
        <rect x="28" y="52" width="10" height="22" rx="1" fill="#e5d5b7" />
        <rect x="40" y="55" width="12" height="19" rx="1" fill="var(--movie)" />
        <rect x="54" y="51" width="9" height="23" rx="1" fill="var(--book)" />
        <rect x="65" y="54" width="11" height="20" rx="1" fill="var(--tv)" />
        <line x1="20" y1="76" x2="96" y2="76" stroke="#42321e" strokeWidth="3" />
      </g>
      <path d="M138 66 Q180 4 222 66 V98 H138 Z" fill="#182230" opacity="0.82" />
      <circle cx="192" cy="30" r="8" fill="var(--book)" opacity="0.85" />
      <circle cx="164" cy="34" r="1.3" fill="#f4f1ea" opacity="0.7" />
      <circle cx="176" cy="22" r="1" fill="#f4f1ea" opacity="0.55" />
      <line x1="180" y1="0" x2="180" y2="28" stroke="#5a4526" strokeWidth="2" />
      <circle cx="180" cy="34" r="7" fill="var(--book)" opacity="0.92" />
      <Person x={132} y={96} scale={1.12} fill="#160f09" />
      <Person x={180} y={92} scale={1.18} fill="#160f09" />
      <Person x={228} y={96} scale={1.12} fill="#160f09" />
      <ellipse cx="180" cy="108" rx="84" ry="18" fill="#3a2a19" />
      <path
        d="M160 100 Q170 94 180 100 Q190 94 200 100 V106 Q190 101 180 106 Q170 101 160 106 Z"
        fill="#f4ead2"
      />
      <rect x="208" y="96" width="10" height="10" rx="2" fill="#e5d5b7" opacity="0.85" />
      <path
        d="M211 93 Q213 88 211 84"
        fill="none"
        stroke="#f4ead2"
        strokeWidth="1.2"
        opacity="0.6"
      />
    </>
  ),

  "campfire-tales": (
    <>
      <defs>
        <linearGradient id="cs-cf-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f1522" />
          <stop offset="100%" stopColor="#0b0e14" />
        </linearGradient>
        <radialGradient id="cs-cf-fire" cx="50%" cy="78%" r="36%">
          <stop offset="0%" stopColor="var(--book)" stopOpacity="0.65" />
          <stop offset="48%" stopColor="var(--movie)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--movie)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-cf-bg)" />
      <Stars />
      <path d="M294 22 A11 11 0 1 0 308 38 A9 9 0 1 1 294 22 Z" fill="#f4f1ea" opacity="0.86" />
      <g fill="#121d26">
        <polygon points="18,96 36,34 54,96" />
        <polygon points="48,96 68,26 88,96" />
        <polygon points="274,96 296,28 318,96" />
        <polygon points="308,96 328,40 348,96" />
        <polygon points="0,98 16,52 32,98" />
        <polygon points="332,98 352,48 368,98" />
      </g>
      <ellipse cx="180" cy="112" rx="190" ry="24" fill="#13191b" />
      <rect width="360" height="120" fill="url(#cs-cf-fire)" />
      <Person x={116} y={92} scale={1.12} fill="#0e1014" />
      <Person x={148} y={88} scale={1.06} fill="#0e1014" />
      <Person x={212} y={88} scale={1.08} fill="#0e1014" />
      <Person x={244} y={92} scale={1.14} fill="#0e1014" />
      <g transform="translate(180 96)">
        <line
          x1="-16"
          y1="6"
          x2="16"
          y2="0"
          stroke="#4f3322"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <line
          x1="-14"
          y1="0"
          x2="16"
          y2="6"
          stroke="#3c2619"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M-10 2 Q-12 -14 0 -24 Q12 -14 10 2 Z" fill="var(--movie)" />
        <path d="M-6 2 Q-6 -10 0 -17 Q6 -10 6 2 Z" fill="var(--book)" />
        <circle cx="-4" cy="-28" r="1.4" fill="var(--book)" opacity="0.85" />
        <circle cx="5" cy="-34" r="1.1" fill="var(--movie)" opacity="0.8" />
        <circle cx="1" cy="-42" r="1" fill="#ffeec2" opacity="0.7" />
      </g>
    </>
  ),

  "starship-crew": (
    <>
      <defs>
        <linearGradient id="cs-sp-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#090c16" />
          <stop offset="100%" stopColor="#121826" />
        </linearGradient>
        <radialGradient id="cs-sp-neb" cx="62%" cy="34%" r="48%">
          <stop offset="0%" stopColor="var(--tv)" stopOpacity="0.42" />
          <stop offset="55%" stopColor="var(--game)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="var(--game)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-sp-bg)" />
      <rect width="360" height="120" fill="url(#cs-sp-neb)" />
      <Stars />
      <g transform="translate(232 42)">
        <circle r="24" fill="var(--tv)" opacity="0.62" />
        <circle r="24" fill="#0c1220" opacity="0.35" cx="8" cy="6" />
        <ellipse
          rx="42"
          ry="9"
          transform="rotate(-14)"
          fill="none"
          stroke="var(--book)"
          strokeWidth="3.5"
          opacity="0.78"
        />
      </g>
      <circle cx="110" cy="36" r="10" fill="var(--movie)" opacity="0.6" />
      <path
        d="M0 0 H360 V120 H0 Z M36 10 Q180 0 324 10 Q344 58 324 102 Q180 92 36 102 Q16 58 36 10 Z"
        fill="#181f2c"
        fillRule="evenodd"
        opacity="0.78"
      />
      <path
        d="M36 10 Q180 0 324 10 Q344 58 324 102 Q180 92 36 102 Q16 58 36 10 Z"
        fill="none"
        stroke="var(--tv)"
        strokeWidth="1.5"
        strokeOpacity="0.45"
      />
      <Person x={136} y={96} scale={1.12} fill="#0b0f17" />
      <Person x={180} y={90} scale={1.24} fill="#0b0f17" />
      <Person x={224} y={96} scale={1.12} fill="#0b0f17" />
      <rect y="106" width="360" height="14" fill="#0a0e16" />
      <g fill="var(--tv)" opacity="0.75">
        <rect x="88" y="111" width="16" height="3" rx="1.5" />
        <rect x="112" y="111" width="6" height="3" rx="1.5" fill="var(--book)" />
        <rect x="242" y="111" width="18" height="3" rx="1.5" />
        <rect x="268" y="111" width="8" height="3" rx="1.5" fill="var(--movie)" />
      </g>
    </>
  ),

  "all-worlds": (
    <>
      <defs>
        <linearGradient id="cs-aw-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#17141f" />
          <stop offset="50%" stopColor="#121720" />
          <stop offset="100%" stopColor="#1d1812" />
        </linearGradient>
        <radialGradient id="cs-aw-m" cx="20%" cy="52%" r="24%">
          <stop offset="0%" stopColor="var(--movie)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--movie)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cs-aw-t" cx="40%" cy="46%" r="24%">
          <stop offset="0%" stopColor="var(--tv)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--tv)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cs-aw-g" cx="62%" cy="52%" r="24%">
          <stop offset="0%" stopColor="var(--game)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--game)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cs-aw-b" cx="82%" cy="48%" r="24%">
          <stop offset="0%" stopColor="var(--book)" stopOpacity="0.38" />
          <stop offset="100%" stopColor="var(--book)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-aw-bg)" />
      <rect width="360" height="120" fill="url(#cs-aw-m)" />
      <rect width="360" height="120" fill="url(#cs-aw-t)" />
      <rect width="360" height="120" fill="url(#cs-aw-g)" />
      <rect width="360" height="120" fill="url(#cs-aw-b)" />
      <Stars />
      <path
        d="M72 62 Q108 26 144 54 T222 64 T294 56"
        fill="none"
        stroke="#f4f1ea"
        strokeOpacity="0.28"
        strokeWidth="1.5"
        strokeDasharray="3 5"
      />
      <g transform="translate(72 62)" fill="var(--movie)">
        <circle r="19" />
        <circle r="4.5" cy="-9" fill="#17141f" />
        <circle r="4.5" cx="8.5" cy="-3" fill="#17141f" />
        <circle r="4.5" cx="5.2" cy="7.5" fill="#17141f" />
        <circle r="4.5" cx="-5.2" cy="7.5" fill="#17141f" />
        <circle r="4.5" cx="-8.5" cy="-3" fill="#17141f" />
        <circle r="3" fill="#f4f1ea" />
      </g>
      <g transform="translate(144 54)" fill="var(--tv)">
        <path
          d="M-7 -12 L-14 -21 M7 -12 L14 -21"
          stroke="var(--tv)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect x="-20" y="-13" width="40" height="27" rx="6" />
        <rect x="-15" y="-8" width="24" height="17" rx="3" fill="#121720" opacity="0.72" />
        <circle cx="14" cy="-2" r="2.2" fill="#f4f1ea" />
        <circle cx="14" cy="4" r="2.2" fill="#121720" opacity="0.65" />
      </g>
      <g transform="translate(222 64)" fill="var(--game)">
        <path d="M-15 -10 C-12 -13 -6 -12 -3 -11 H3 C6 -12 12 -13 15 -10 C20 -5 23 8 20 14 C18 18 13 18 10 13 L6 6 H-6 L-10 13 C-13 18 -18 18 -20 14 C-23 8 -20 -5 -15 -10 Z" />
        <rect x="-14" y="-3" width="9" height="3" rx="1" fill="#17141f" />
        <rect x="-11" y="-6" width="3" height="9" rx="1" fill="#17141f" />
        <circle cx="10" cy="-3" r="2" fill="#f4f1ea" />
        <circle cx="14" cy="1" r="2" fill="#17141f" />
      </g>
      <g transform="translate(294 56)" fill="var(--book)">
        <path d="M0 -10 C-7 -14 -15 -14 -21 -11 V11 C-15 8 -7 9 0 14 Z" />
        <path d="M0 -10 C7 -14 15 -14 21 -11 V11 C15 8 7 9 0 14 Z" fill="#ffe694" />
        <line x1="0" y1="-10" x2="0" y2="14" stroke="#1d1812" strokeWidth="1.5" opacity="0.5" />
      </g>
    </>
  ),

  "cafe-table": (
    <>
      <defs>
        <linearGradient id="cs-cf2-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1b1615" />
          <stop offset="100%" stopColor="#100d0d" />
        </linearGradient>
        <radialGradient id="cs-cf2-lamp1" cx="30%" cy="28%" r="28%">
          <stop offset="0%" stopColor="var(--book)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--book)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cs-cf2-lamp2" cx="70%" cy="28%" r="28%">
          <stop offset="0%" stopColor="var(--movie)" stopOpacity="0.34" />
          <stop offset="100%" stopColor="var(--movie)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="120" fill="url(#cs-cf2-bg)" />
      <rect width="360" height="120" fill="url(#cs-cf2-lamp1)" />
      <rect width="360" height="120" fill="url(#cs-cf2-lamp2)" />
      <g opacity="0.28">
        <rect x="24" y="18" width="90" height="54" rx="4" fill="#2a3342" />
        <rect x="136" y="18" width="88" height="54" rx="4" fill="#2a3342" />
        <rect x="246" y="18" width="90" height="54" rx="4" fill="#2a3342" />
        <circle cx="52" cy="54" r="4" fill="var(--book)" />
        <circle cx="92" cy="48" r="3" fill="var(--tv)" />
        <circle cx="180" cy="50" r="4" fill="var(--movie)" />
        <circle cx="288" cy="52" r="4" fill="var(--book)" />
        <circle cx="318" cy="44" r="3" fill="var(--game)" />
      </g>
      <g stroke="#4f3e34" strokeWidth="1.5">
        <line x1="108" y1="0" x2="108" y2="26" />
        <line x1="252" y1="0" x2="252" y2="26" />
      </g>
      <path d="M92 26 H124 L118 16 H98 Z" fill="var(--book)" opacity="0.88" />
      <path d="M236 26 H268 L262 16 H242 Z" fill="var(--movie)" opacity="0.85" />
      <Person x={98} y={90} scale={1.12} fill="#141010" />
      <Person x={152} y={86} scale={1.18} fill="#141010" />
      <Person x={208} y={86} scale={1.18} fill="#141010" />
      <Person x={262} y={90} scale={1.12} fill="#141010" />
      <rect x="64" y="96" width="232" height="24" rx="6" fill="#2f2420" />
      <rect x="116" y="88" width="9" height="9" rx="2" fill="#f4ead2" opacity="0.88" />
      <rect x="166" y="89" width="22" height="7" rx="1.5" fill="var(--book)" opacity="0.9" />
      <rect x="234" y="88" width="9" height="9" rx="2" fill="#f4ead2" opacity="0.88" />
      <rect x="200" y="85" width="16" height="11" rx="2" fill="var(--movie)" opacity="0.86" />
      <line x1="200" y1="88" x2="216" y2="88" stroke="#f4f1ea" strokeWidth="1.5" />
    </>
  ),
};

export function ClubSceneArt({ scene }: { scene: ClubScene }) {
  return (
    <svg
      className="club-scene-svg"
      viewBox="0 0 360 120"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {SCENES[scene]}
    </svg>
  );
}
