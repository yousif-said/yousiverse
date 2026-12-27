export function logoSvg({
  stroke = 3.2,
  aura = 8.4,
  rx = 45.5,
  ry = 25,
  glass = true,
}: {
  stroke?: number;
  aura?: number;
  rx?: number;
  ry?: number;
  glass?: boolean;
} = {}): string {
  const c = 50;
  const cross = (rx * ry) / Math.hypot(rx, ry);
  const fx = (c - cross).toFixed(2);
  const fy = (c + cross).toFixed(2);
  const minX = c - rx;
  const maxX = c + rx;
  const hTop = c - ry;
  const hBot = c + ry;
  const vLeft = c - ry;
  const vRight = c + ry;
  const vTop = c - rx;
  const vBot = c + rx;

  const drawPaths = (paths: string[], width: number, extra = "") =>
    `<g fill="none" stroke-width="${width}" stroke-linecap="round"${extra}>${paths.join("")}</g>`;

  const vBack = [
    `<path d="M${c} ${vTop} A${ry} ${rx} 0 0 1 ${vRight} ${c}" stroke="url(#yg-v-q2)"/>`,
    `<path d="M${vRight} ${c} A${ry} ${rx} 0 0 1 ${c} ${vBot}" stroke="url(#yg-v-q3)"/>`,
  ];
  const hBack = [
    `<path d="M${minX} ${c} A${rx} ${ry} 0 0 1 ${c} ${hTop}" stroke="url(#yg-h-q1)"/>`,
    `<path d="M${c} ${hTop} A${rx} ${ry} 0 0 1 ${maxX} ${c}" stroke="url(#yg-h-q2)"/>`,
  ];
  const hFront = [
    `<path d="M${maxX} ${c} A${rx} ${ry} 0 0 1 ${c} ${hBot}" stroke="url(#yg-h-q3)"/>`,
    `<path d="M${c} ${hBot} A${rx} ${ry} 0 0 1 ${minX} ${c}" stroke="url(#yg-h-q4)"/>`,
  ];
  const vFront = [
    `<path d="M${vLeft} ${c} A${ry} ${rx} 0 0 1 ${c} ${vTop}" stroke="url(#yg-v-q1)"/>`,
    `<path d="M${c} ${vBot} A${ry} ${rx} 0 0 1 ${vLeft} ${c}" stroke="url(#yg-v-q4)"/>`,
  ];

  const cX = c - cross;
  const cY = c + cross;
  const cusp = `M${(cX + 1.5).toFixed(2)} ${(cY + 1.4).toFixed(2)} Q${(cX + 3.2).toFixed(2)} ${(cY - 1.5).toFixed(2)} ${(cX - 1.6).toFixed(2)} ${(cY - 9.2).toFixed(2)} Q${(cX - 2.6).toFixed(2)} ${(cY - 1.8).toFixed(2)} ${(cX + 9.2).toFixed(2)} ${(cY + 2.2).toFixed(2)} Z`;

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
    "<defs>",
    '<radialGradient id="yg-glass" cx="46%" cy="46%" r="54%">',
    '<stop offset="0%" stop-color="#0b0c12" stop-opacity="0.26"/>',
    '<stop offset="68%" stop-color="#141724" stop-opacity="0.36"/>',
    '<stop offset="100%" stop-color="#272c40" stop-opacity="0.44"/>',
    "</radialGradient>",
    '<radialGradient id="yg-flare" cx="50%" cy="50%" r="50%">',
    '<stop offset="0%" stop-color="#fffbe8" stop-opacity="0.92"/>',
    '<stop offset="36%" stop-color="#fde6a0" stop-opacity="0.46"/>',
    '<stop offset="68%" stop-color="#f6a256" stop-opacity="0.14"/>',
    '<stop offset="100%" stop-color="#f6a256" stop-opacity="0"/>',
    "</radialGradient>",
    `<linearGradient id="yg-h-q1" gradientUnits="userSpaceOnUse" x1="${minX}" y1="${c}" x2="${c}" y2="${hTop}">`,
    '<stop offset="0%" stop-color="#f44b4b"/><stop offset="100%" stop-color="#9d2767"/></linearGradient>',
    `<linearGradient id="yg-h-q2" gradientUnits="userSpaceOnUse" x1="${c}" y1="${hTop}" x2="${maxX}" y2="${c}">`,
    '<stop offset="0%" stop-color="#7c3aed"/><stop offset="50%" stop-color="#5b7cfa"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient>',
    `<linearGradient id="yg-h-q3" gradientUnits="userSpaceOnUse" x1="${maxX}" y1="${c}" x2="${c}" y2="${hBot}">`,
    '<stop offset="0%" stop-color="#38bdf8"/><stop offset="54%" stop-color="#7ef3e0"/><stop offset="100%" stop-color="#fff5d1"/></linearGradient>',
    `<linearGradient id="yg-h-q4" gradientUnits="userSpaceOnUse" x1="${c}" y1="${hBot}" x2="${minX}" y2="${c}">`,
    '<stop offset="0%" stop-color="#fff8dc"/><stop offset="32%" stop-color="#f6b662"/><stop offset="70%" stop-color="#f26b4e"/><stop offset="100%" stop-color="#f44b4b"/></linearGradient>',
    `<linearGradient id="yg-v-q1" gradientUnits="userSpaceOnUse" x1="${vLeft}" y1="${c}" x2="${c}" y2="${vTop}">`,
    '<stop offset="0%" stop-color="#f44b52"/><stop offset="100%" stop-color="#e04090"/></linearGradient>',
    `<linearGradient id="yg-v-q2" gradientUnits="userSpaceOnUse" x1="${c}" y1="${vTop}" x2="${vRight}" y2="${c}">`,
    '<stop offset="0%" stop-color="#e04090"/><stop offset="48%" stop-color="#7c3aed"/><stop offset="100%" stop-color="#3b5998"/></linearGradient>',
    `<linearGradient id="yg-v-q3" gradientUnits="userSpaceOnUse" x1="${vRight}" y1="${c}" x2="${c}" y2="${vBot}">`,
    '<stop offset="0%" stop-color="#3b6978"/><stop offset="48%" stop-color="#6e9887"/><stop offset="100%" stop-color="#f0c44d"/></linearGradient>',
    `<linearGradient id="yg-v-q4" gradientUnits="userSpaceOnUse" x1="${c}" y1="${vBot}" x2="${vLeft}" y2="${c}">`,
    '<stop offset="0%" stop-color="#f0c44d"/><stop offset="42%" stop-color="#fff8dc"/><stop offset="72%" stop-color="#f6a256"/><stop offset="100%" stop-color="#f44b52"/></linearGradient>',
    "</defs>",
    ...(glass
      ? [
          `<ellipse cx="${c}" cy="${c}" rx="${ry}" ry="${rx}" fill="url(#yg-glass)"/>`,
          `<ellipse cx="${c}" cy="${c}" rx="${rx}" ry="${ry}" fill="url(#yg-glass)"/>`,
        ]
      : []),
    drawPaths(vBack, aura, ' opacity="0.2"'),
    drawPaths(vBack, stroke, ' opacity="0.72"'),
    drawPaths(hBack, aura, ' opacity="0.2"'),
    drawPaths(hBack, stroke, ' opacity="0.78"'),
    drawPaths(hFront, aura, ' opacity="0.26"'),
    drawPaths(hFront, stroke),
    drawPaths(vFront, aura, ' opacity="0.26"'),
    drawPaths(vFront, stroke),
    `<circle cx="${fx}" cy="${fy}" r="12" fill="url(#yg-flare)"/>`,
    `<path d="${cusp}" fill="#fffbe8" opacity="0.9"/>`,
    "</svg>",
  ].join("");
}
