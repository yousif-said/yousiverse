import { authorPath, creatorLine, personPath } from "@/lib/creators";
import { type LibraryStatus, statusLabel } from "@/lib/library";
import { MEDIA, type MediaType, mediaPath, type SearchView } from "@/lib/media";
import type { TitleArt } from "@/lib/titles";

export type PaletteLead =
  | { kind: "title"; title: TitleArt }
  | { kind: "person"; name: string; picture?: string | null };

export type PaletteItem = {
  key: string;
  href: string;
  lead: PaletteLead;
  name: string;
  sub: string;
};

export type TitlesFound = {
  results: (TitleArt & {
    authors?: string[];
    status: LibraryStatus | null;
    score?: number;
  })[];
  unavailable: MediaType[];
  creators?: {
    people: {
      id: string;
      name: string;
      knownFor: string | null;
      photoUrl?: string | null;
      titles: string[];
    }[];
    authors: { name: string; key: string | null }[];
  };
};

export function titlesTogether(answers: TitlesFound[]): TitlesFound {
  return {
    results: answers
      .flatMap((answer) => answer.results)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
    unavailable: answers.flatMap((answer) => answer.unavailable),
    creators: {
      people: answers.flatMap((answer) => answer.creators?.people ?? []),
      authors: answers.flatMap((answer) => answer.creators?.authors ?? []),
    },
  };
}

const SHOWN = 8;

function titleItems(found: TitlesFound): PaletteItem[] {
  return found.results.map((title) => ({
    key: `title:${title.type}:${title.providerId}`,
    href: mediaPath(title.type, title.providerId),
    lead: { kind: "title", title },
    name: title.title,
    sub: [
      MEDIA[title.type].one,
      title.releaseYear ?? "TBA",
      title.authors?.[0],
      title.status && statusLabel(title.status, title.type),
    ]
      .filter(Boolean)
      .join(" · "),
  }));
}

function creatorItems({ creators }: TitlesFound): PaletteItem[] {
  const { people = [], authors = [] } = creators ?? {};
  return [
    ...people.map(
      (person): PaletteItem => ({
        key: `creator:${person.id}`,
        href: personPath(person.id),
        lead: { kind: "person", name: person.name, picture: person.photoUrl },
        name: person.name,
        sub: creatorLine(person),
      }),
    ),
    ...authors.map(
      (author): PaletteItem => ({
        key: `author:${author.name}`,
        href: authorPath(author.key ?? author.name),
        lead: { kind: "person", name: author.name },
        name: author.name,
        sub: "Author",
      }),
    ),
  ];
}

export function paletteItems(view: SearchView, found: TitlesFound): PaletteItem[] {
  return (view === "creators" ? creatorItems(found) : titleItems(found)).slice(0, SHOWN);
}

export function missingNote(unavailable: MediaType[]): string | undefined {
  const names = unavailable.map((type) => MEDIA[type].label);
  const last = names.pop();
  if (!last) return undefined;
  const listed = names.length > 0 ? `${names.join(", ")} and ${last}` : last;
  return `${listed} couldn't be searched. Try again.`;
}
