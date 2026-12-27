const JOINING = new Set([
  "a",
  "an",
  "and",
  "at",
  "for",
  "from",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
]);

/** Words many titles share without belonging together. */
const COMMON = new Set(
  "beyond book chapter collection dark day edition episode game last legend life love man movie new night one origins part return rise season second series story tale tales third time two volume war wars woman world".split(
    " ",
  ),
);

const LONGEST_NAME = 6;
const SMALLEST_SHARE = 0.2;
const FULLER_NAME_SHARE = 0.6;
const ARTICLE_SHARE = 2 / 3;

const bare = (word: string) => word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
const isNumber = (word: string) => /^(\d+|[ivx]+)$/.test(word);
const endsPhrase = (word: string) => /[:,;–—-]$/.test(word);

type Phrase = { key: string; words: number; titles: Set<number>; leads: boolean; shown: string[] };

function phrasesIn(titles: string[]): Phrase[] {
  const phrases = new Map<string, Phrase>();
  titles.forEach((title, index) => {
    const words = title.split(/\s+/).filter((word) => bare(word) !== "");
    words.forEach((_, start) => {
      const before = bare(words[start - 1] ?? "");
      const first = bare(words[start] ?? "");
      if (JOINING.has(first) || isNumber(first)) return;
      for (let length = 1; length <= LONGEST_NAME && start + length <= words.length; length++) {
        const run = words.slice(start, start + length);
        const last = bare(run.at(-1) ?? "");
        if (!JOINING.has(last) && !isNumber(last)) {
          const key = run.map(bare).join(" ");
          const phrase = phrases.get(key) ?? {
            key,
            words: length,
            titles: new Set<number>(),
            leads: false,
            shown: [],
          };
          phrase.titles.add(index);
          phrase.leads ||= start === 0 || (start === 1 && ["a", "an", "the"].includes(before));
          const article = ["a", "an", "the"].includes(before) ? `${words[start - 1]} ` : "";
          phrase.shown.push(article + run.join(" ").replace(/[:,;–—-]+$/, ""));
          phrases.set(key, phrase);
        }
        if (endsPhrase(run.at(-1) ?? "")) break;
      }
    });
  });
  return [...phrases.values()];
}

const articleOf = (shown: string) => /^(a|an|the)\s/i.exec(shown)?.[1]?.toLowerCase() ?? "";

function asWritten({ shown }: Phrase): string {
  const plain = shown.map((name) => name.replace(/^(a|an|the)\s+/i, ""));
  const [name = ""] = plain;
  for (const article of ["the", "a", "an"]) {
    const holding = shown.filter((each) => articleOf(each) === article).length;
    if (holding / shown.length >= (article === "the" ? ARTICLE_SHARE : 1)) {
      return `${article.charAt(0).toUpperCase()}${article.slice(1)} ${name}`;
    }
  }
  return name;
}

/** What a franchise's titles have in common, or null where they share no name. */
export function commonName(titles: string[]): string | null {
  const least = Math.max(2, Math.ceil(titles.length * SMALLEST_SHARE));
  const shared = phrasesIn(titles)
    .filter(({ titles: holding }) => holding.size >= least)
    .filter(({ leads, words, key }) => leads && (words > 1 || (key.length > 2 && !COMMON.has(key))))
    .sort(
      (a, b) =>
        b.titles.size - a.titles.size ||
        b.words - a.words ||
        b.key.length - a.key.length ||
        a.key.localeCompare(b.key),
    );
  const [widest] = shared;
  if (!widest) return null;
  const fullest = shared
    .filter(
      ({ key, titles: holding }) =>
        ` ${key} `.includes(` ${widest.key} `) &&
        holding.size > 1 &&
        holding.size >= widest.titles.size * FULLER_NAME_SHARE,
    )
    .sort((a, b) => b.words - a.words || b.titles.size - a.titles.size)[0];
  return asWritten(fullest ?? widest);
}

const KIND_OF_FRANCHISE =
  /\s+\(?((film|movie|book|novel|video game|game|tv|television|media)\s+)?(series|franchise|trilogy|saga|universe)\)?$/i;

/** The franchise most of the approved links name, as Wikidata calls it, without what kind of thing it is. */
export function franchiseNamed(names: string[]): string | null {
  const counts = new Map<string, number>();
  for (const name of names) {
    const plain = name.replace(KIND_OF_FRANCHISE, "").trim();
    if (plain) counts.set(plain, (counts.get(plain) ?? 0) + 1);
  }
  const [most] = [...counts].sort(
    ([a, countA], [b, countB]) => countB - countA || a.length - b.length || a.localeCompare(b),
  );
  return most?.[0] ?? null;
}
