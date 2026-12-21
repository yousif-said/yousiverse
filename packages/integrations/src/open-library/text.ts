import { isLatin } from "../words";

const MAX_SUBJECTS = 6;

export function latinName(names: string[]): string | null {
  const inCapitals = (word: string) => word.length > 1 && word === word.toUpperCase();
  const isNameWord = (word: string) => /^\p{Lu}[\p{L}'’-]+$/u.test(word) && !inCapitals(word);
  const lowered = (words: string[]) => words.map((word) => word.toLowerCase());

  const spellings = names.filter(isLatin).map((name) => name.trim().split(/\s+/));
  const familyNames = new Set(
    spellings.flatMap((words) => {
      const capitals = words.filter(inCapitals);
      return words.length > 1 && capitals.length === 1 ? lowered(capitals) : [];
    }),
  );
  const candidates = spellings.filter(
    (words) =>
      words.length <= 2 && words.every(isNameWord) && new Set(lowered(words)).size === words.length,
  );
  const timesAt = (place: 0 | -1) => {
    const times = new Map<string, number>();
    for (const word of candidates.flatMap((words) => lowered(words).at(place) ?? [])) {
      times.set(word, (times.get(word) ?? 0) + 1);
    }
    return (words: string[]) => times.get(lowered(words).at(place) ?? "") ?? 0;
  };
  const [first, last] = [timesAt(0), timesAt(-1)];
  const usual = (words: string[]) => first(words) + last(words);
  const endsInFamilyName = (words: string[]) =>
    Number(familyNames.has(lowered(words).at(-1) ?? ""));

  const [best] = candidates.sort(
    (a, b) => endsInFamilyName(b) - endsInFamilyName(a) || usual(b) - usual(a),
  );
  return best?.join(" ") ?? null;
}

type Named = {
  title: string;
  author_name: string[];
  author_alternative_name: string[];
  cover_i?: number;
  editions?: { docs: { title?: string; language: string[]; cover_i?: number }[] };
};

export function inEnglish(doc: Named): {
  title: string;
  authors: string[];
  otherNames: string[];
  coverId: number | undefined;
} {
  const edition = doc.editions?.docs[0];
  const english = edition?.language.includes("eng") ? edition.title : undefined;
  const title = !isLatin(doc.title) && english ? english : doc.title;
  const known = latinName(doc.author_alternative_name);
  return {
    title,
    authors: doc.author_name.map((author) => (isLatin(author) ? author : (known ?? author))),
    otherNames: [doc.title, edition?.title].filter(
      (name): name is string => name !== undefined && name !== title,
    ),
    coverId: doc.cover_i ?? edition?.cover_i,
  };
}

export function plainDescription(description: string | undefined): string | null {
  if (!description) return null;
  const text = description
    .replace(/\r\n/g, "\n")
    // Everything after a rule or an "Also contained in" list is editorial, not description.
    .split(/\n-{4,}|\n\s*\**Also contained in/i)[0]
    ?.replace(/\(\[[^\]]*\]\[\d+\]\)/g, "")
    .replace(/\[([^\]]+)\](\[\d+\]|\([^)]*\))/g, "$1")
    .replace(/^\s*\[\d+\]:.*$/gm, "")
    .replace(/(\*\*|__|\*|_)(?=\S)(.+?)(?<=\S)\1/g, "$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text || null;
}

export function readableSubjects(subjects: string[]): string[] {
  const seen = new Set<string>();
  return subjects
    .filter((subject) => {
      const key = subject.toLowerCase();
      if (/[:=,]/.test(subject) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_SUBJECTS);
}
