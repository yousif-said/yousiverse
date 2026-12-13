import type { IconName } from "@/components/ui/icon";
import { authorPath, creatorLine, personPath } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { type LibraryEntry, type LibraryStatus, statusLabel } from "@/lib/library";
import { progressLine } from "@/lib/library-view";
import { universePath } from "@/lib/links";
import { MEDIA, type MediaType, mediaPath } from "@/lib/media";
import { profilePath } from "@/lib/profile";
import type { TitleArt } from "@/lib/titles";

export type PaletteLead =
  | { kind: "title"; title: TitleArt }
  | { kind: "person"; username: string; name: string; picture?: string | null }
  | { kind: "icon"; icon: IconName };

export type PaletteItem = {
  key: string;
  href: string;
  lead: PaletteLead;
  name: string;
  sub: string;
};

export type PaletteGroup = {
  label: string;
  items: PaletteItem[];

  note?: string;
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

export type PaletteSources = {
  titles?: TitlesFound;

  people?: { username: string; name: string; picture?: string | null }[];
  universes?: { id: string; name: string; titles: unknown[] }[];

  lists?: { id: string; name: string; itemCount: number }[];
  clubs?: { id: string; name: string; memberCount: number }[];

  foundLists?: { id: string; name: string; owner: string; mine: boolean }[];
  foundClubs?: { id: string; name: string; memberCount: number }[];

  underWay?: (TitleArt & { progress: LibraryEntry["progress"] })[];
};

const TITLES_SHOWN = 7;
const RESUME_SHOWN = 4;
const CREATORS_SHOWN = 4;
const PEOPLE_SHOWN = 5;

const titleKey = (title: TitleArt) => `title:${title.type}:${title.providerId}`;

function namesOf(types: MediaType[]): string {
  const names = types.map((type) => MEDIA[type].label);
  const last = names.pop();
  return names.length > 0 ? `${names.join(", ")} and ${last}` : `${last}`;
}

export function paletteGroups(
  query: string,
  sources: PaletteSources,
  today: string,
): PaletteGroup[] {
  const listsAndClubs: PaletteItem[] = [
    ...(sources.lists ?? []).map(
      (list): PaletteItem => ({
        key: `list:${list.id}`,
        href: `/lists/${list.id}`,
        lead: { kind: "icon", icon: "list" },
        name: list.name,
        sub: `List · ${pluralize(list.itemCount, "title")}`,
      }),
    ),
    ...(sources.clubs ?? []).map(
      (club): PaletteItem => ({
        key: `club:${club.id}`,
        href: `/clubs/${club.id}`,
        lead: { kind: "icon", icon: "clubs" },
        name: club.name,
        sub: `Club · ${pluralize(club.memberCount, "member")}`,
      }),
    ),
  ];
  const shown = (group: PaletteGroup) => group.items.length > 0 || group.note !== undefined;

  if (!query) {
    const resume = (sources.underWay ?? []).slice(0, RESUME_SHOWN).map(
      (title): PaletteItem => ({
        key: titleKey(title),
        href: mediaPath(title.type, title.providerId),
        lead: { kind: "title", title },
        name: title.title,
        sub: title.progress ? progressLine(title.progress, today).text : MEDIA[title.type].one,
      }),
    );
    return [
      { label: "Pick up where you left off", items: resume },
      { label: "Your lists and clubs", items: listsAndClubs },
    ].filter(shown);
  }

  const matches = (text: string) => text.toLowerCase().includes(query.toLowerCase());
  const { people: screenPeople = [], authors = [] } = sources.titles?.creators ?? {};
  const creators: PaletteItem[] = [
    ...screenPeople.map(
      (person): PaletteItem => ({
        key: `creator:${person.id}`,
        href: personPath(person.id),
        lead: {
          kind: "person",
          username: person.name,
          name: person.name,
          picture: person.photoUrl,
        },
        name: person.name,
        sub: creatorLine(person),
      }),
    ),
    ...authors.map(
      (author): PaletteItem => ({
        key: `author:${author.name}`,
        href: authorPath(author.key ?? author.name),
        lead: { kind: "person", username: author.name, name: author.name },
        name: author.name,
        sub: "Author",
      }),
    ),
  ];
  const unavailable = sources.titles?.unavailable ?? [];
  const titlesNote =
    unavailable.length > 0 ? `${namesOf(unavailable)} could not be searched right now.` : undefined;

  return [
    {
      label: "Titles",
      note: titlesNote,
      items: (sources.titles?.results ?? []).slice(0, TITLES_SHOWN).map(
        (title): PaletteItem => ({
          key: titleKey(title),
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
        }),
      ),
    },
    { label: "Creators", items: creators.slice(0, CREATORS_SHOWN) },
    {
      label: "Users",
      items: (sources.people ?? []).slice(0, PEOPLE_SHOWN).map(
        (person): PaletteItem => ({
          key: `person:${person.username}`,
          href: profilePath(person.username),
          lead: { kind: "person", ...person },
          name: person.name,
          sub: `@${person.username}`,
        }),
      ),
    },
    {
      label: "Lists",
      items: (sources.foundLists ?? []).map(
        (list): PaletteItem => ({
          key: `list:${list.id}`,
          href: `/lists/${list.id}`,
          lead: { kind: "icon", icon: "list" },
          name: list.name,
          sub: list.mine ? "Your list" : `List by @${list.owner}`,
        }),
      ),
    },
    {
      label: "Clubs",
      items: (sources.foundClubs ?? []).map(
        (club): PaletteItem => ({
          key: `club:${club.id}`,
          href: `/clubs/${club.id}`,
          lead: { kind: "icon", icon: "clubs" },
          name: club.name,
          sub: `Club · ${pluralize(club.memberCount, "member")}`,
        }),
      ),
    },
    {
      label: "Youniverses",
      items: (sources.universes ?? [])
        .filter((universe) => matches(universe.name))
        .map(
          (universe): PaletteItem => ({
            key: `universe:${universe.id}`,
            href: universePath(universe.id),
            lead: { kind: "icon", icon: "orbit" },
            name: universe.name,
            sub: `Youniverse · ${pluralize(universe.titles.length, "title")}`,
          }),
        ),
    },
  ].filter(shown);
}
