/** Plain work on words that the provider clients and the search that ranks their answers share. */

/**
 * How many single changes (a letter added, dropped, or swapped for another, or two neighbours
 * exchanged) turn one text into the other. Stops counting past `most`, where two texts are
 * simply different.
 */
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

/** True when every letter in the text is from the Latin alphabet, and there is at least one. */
export function isLatin(text: string): boolean {
  return /\p{Script=Latin}/u.test(text) && !/[^\p{Script=Latin}\P{L}]/u.test(text);
}

/** A typed text with one word cut to its start: the words before it, the start, the words after. */
export type Shortened = { before: string[]; start: string; after: string[] };

const SHORTEST_CUT = 5;
const MOST_CUTS = 2;

/**
 * Ways to ask again for a text that found nothing, each with one of its longer words cut to
 * its first half: a slip late in a word, or two words run together, no longer stands in the
 * way ("daddy daycare" becomes "daddy day"). The longest words are cut first, and of two as
 * long the later one, because the start of a name is the part most often typed right.
 */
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
