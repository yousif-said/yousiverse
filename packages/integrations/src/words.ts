export function editDistance(from: string, to: string, most = Number.POSITIVE_INFINITY): number {
  if (from === to) return 0;
  if (Math.abs(from.length - to.length) > most) return most + 1;
  let twoBack: number[] = [];
  let previous = Array.from({ length: to.length + 1 }, (_, column) => column);
  for (let row = 1; row <= from.length; row++) {
    const current = [row];
    let least = row;
    for (let column = 1; column <= to.length; column++) {
      const same = from[row - 1] === to[column - 1];
      let cost = Math.min(
        (previous[column] ?? 0) + 1,
        (current[column - 1] ?? 0) + 1,
        (previous[column - 1] ?? 0) + (same ? 0 : 1),
      );
      const exchanged =
        row > 1 &&
        column > 1 &&
        from[row - 1] === to[column - 2] &&
        from[row - 2] === to[column - 1];
      if (exchanged) cost = Math.min(cost, (twoBack[column - 2] ?? 0) + 1);
      current.push(cost);
      least = Math.min(least, cost);
    }
    if (least > most) return most + 1;
    twoBack = previous;
    previous = current;
  }
  return previous[to.length] ?? 0;
}

export function isLatin(text: string): boolean {
  return /\p{Script=Latin}/u.test(text) && !/[^\p{Script=Latin}\P{L}]/u.test(text);
}

export type Shortened = { before: string[]; start: string; after: string[] };

const SHORTEST_CUT = 5;
const MOST_CUTS = 2;

export function shortened(text: string): Shortened[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words
    .map((word, index) => ({ word, index }))
    .filter(({ word }) => word.length >= SHORTEST_CUT)
    .sort((a, b) => b.word.length - a.word.length || b.index - a.index)
    .slice(0, MOST_CUTS)
    .map(({ word, index }) => ({
      before: words.slice(0, index),
      start: word.slice(0, Math.max(3, Math.floor(word.length / 2))),
      after: words.slice(index + 1),
    }));
}
