const MOST = 5;
const AS_CLOSE = 0.08;
const CLOSE = 0.6;

/** The titles that answer a search about equally well, best first. Always the best one, close or not. */
export function topMatches<Title extends { score: number }>(results: Title[]): Title[] {
  const [best, ...rest] = [...results].sort((a, b) => b.score - a.score);
  if (!best) return [];
  if (best.score < CLOSE) return [best];
  return [best, ...rest.filter(({ score }) => best.score - score <= AS_CLOSE)].slice(0, MOST);
}
