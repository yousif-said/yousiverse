export function logoSvg({
  stroke = 4.2,
  aura = 10,
  rx = 45,
  ry = 25,
}: {
  stroke?: number;
  aura?: number;
  rx?: number;
  ry?: number;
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
  const hAll = [
    `<path d="M${minX} ${c} A${rx} ${ry} 0 0 1 ${c} ${hTop}" stroke="url(#yg-h-q1)"/>`,
    `<path d="M${c} ${hTop} A${rx} ${ry} 0 0 1 ${maxX} ${c}" stroke="url(#yg-h-q2)"/>`,
    `<path d="M${maxX} ${c} A${rx} ${ry} 0 0 1 ${c} ${hBot}" stroke="url(#yg-h-q3)"/>`,
    `<path d="M${c} ${hBot} A${rx} ${ry} 0 0 1 ${minX} ${c}" stroke="url(#yg-h-q4)"/>`,
  ];
  const vFront = [
    `<path d="M${vLeft} ${c} A${ry} ${rx} 0 0 1 ${c} ${vTop}" stroke="url(#yg-v-q1)"/>`,
    `<path d="M${c} ${vBot} A${ry} ${rx} 0 0 1 ${vLeft} ${c}" stroke="url(#yg-v-q4)"/>`,
  ];

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
    "<defs>",
    '<radialGradient id="yg-flare" cx="50%" cy="50%" r="50%">',
    '<stop offset="0%" stop-color="#fff8d6" stop-opacity="0.92"/>',
    '<stop offset="36%" stop-color="#fde68a" stop-opacity="0.44"/>',
    '<stop offset="68%" stop-color="#fb923c" stop-opacity="0.14"/>',
    '<stop offset="100%" stop-color="#fb923c" stop-opacity="0"/>',
    "</radialGradient>",
    `<linearGradient id="yg-h-q1" gradientUnits="userSpaceOnUse" x1="${minX}" y1="${c}" x2="${c}" y2="${hTop}">`,
    '<stop offset="0%" stop-color="#ff5e5b"/><stop offset="100%" stop-color="#e1308a"/></linearGradient>',
    `<linearGradient id="yg-h-q2" gradientUnits="userSpaceOnUse" x1="${c}" y1="${hTop}" x2="${maxX}" y2="${c}">`,
    '<stop offset="0%" stop-color="#e1308a"/><stop offset="48%" stop-color="#6366f1"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient>',
    `<linearGradient id="yg-h-q3" gradientUnits="userSpaceOnUse" x1="${maxX}" y1="${c}" x2="${c}" y2="${hBot}">`,
    '<stop offset="0%" stop-color="#38bdf8"/><stop offset="52%" stop-color="#2dd4bf"/><stop offset="100%" stop-color="#eab308"/></linearGradient>',
    `<linearGradient id="yg-h-q4" gradientUnits="userSpaceOnUse" x1="${c}" y1="${hBot}" x2="${minX}" y2="${c}">`,
    '<stop offset="0%" stop-color="#eab308"/><stop offset="35%" stop-color="#fde68a"/><stop offset="72%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ff5e5b"/></linearGradient>',
    `<linearGradient id="yg-v-q1" gradientUnits="userSpaceOnUse" x1="${vLeft}" y1="${c}" x2="${c}" y2="${vTop}">`,
    '<stop offset="0%" stop-color="#ff5e5b"/><stop offset="100%" stop-color="#e1308a"/></linearGradient>',
    `<linearGradient id="yg-v-q2" gradientUnits="userSpaceOnUse" x1="${c}" y1="${vTop}" x2="${vRight}" y2="${c}">`,
    '<stop offset="0%" stop-color="#e1308a"/><stop offset="48%" stop-color="#6366f1"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient>',
    `<linearGradient id="yg-v-q3" gradientUnits="userSpaceOnUse" x1="${vRight}" y1="${c}" x2="${c}" y2="${vBot}">`,
    '<stop offset="0%" stop-color="#38bdf8"/><stop offset="52%" stop-color="#2dd4bf"/><stop offset="100%" stop-color="#eab308"/></linearGradient>',
    `<linearGradient id="yg-v-q4" gradientUnits="userSpaceOnUse" x1="${c}" y1="${vBot}" x2="${vLeft}" y2="${c}">`,
    '<stop offset="0%" stop-color="#eab308"/><stop offset="35%" stop-color="#fde68a"/><stop offset="72%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ff5e5b"/></linearGradient>',
    "</defs>",
    drawPaths(vBack, aura, ' opacity="0.22"'),
    drawPaths(vBack, stroke, ' opacity="0.82"'),
    drawPaths(hAll, aura, ' opacity="0.26"'),
    drawPaths(hAll, stroke),
    drawPaths(vFront, aura, ' opacity="0.26"'),
    drawPaths(vFront, stroke),
    `<circle cx="${fx}" cy="${fy}" r="11" fill="url(#yg-flare)"/>`,
    "</svg>",
  ].join("");
}
