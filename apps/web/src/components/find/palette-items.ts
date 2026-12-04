import type { IconName } from "@/components/ui/icon";
import { authorPath, personPath, tradeOf } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { type LibraryEntry, type LibraryStatus, statusLabel } from "@/lib/library";
import { progressLine } from "@/lib/library-view";
import { universePath } from "@/lib/links";
import { MEDIA, type MediaType, mediaPath, searchPath } from "@/lib/media";
import { profilePath } from "@/lib/profile";
import type { TitleArt } from "@/lib/titles";

/** What leads a row: a title's artwork, a person's picture or initials, or an icon. */
export type PaletteLead =
  | { kind: "title"; title: TitleArt }
  | { kind: "person"; username: string; name: string; picture?: string | null }
  | { kind: "icon"; icon: IconName };

export type PaletteItem = {
  /** Unique among everything the palette lists at once. */
  key: string;
  href: string;
  lead: PaletteLead;
  name: string;
  sub: string;
};

export type PaletteGroup = {
  /**
   * Null for the actions at the end, which take the text somewhere else to search: they stand
   * apart from the results and are drawn differently.
   */
  label: string | null;
  items: PaletteItem[];
  /** Something this group could not show, said in its place. */
  note?: string;
};

/** What the palette has to draw on. A part that has not loaded, or was not asked for, is left out. */
export type PaletteSources = {
  /**
   * Titles the catalog found for the text, the media types whose source did not answer, and the
   * creators the text may have named.
   */
  titles?: {
    results: (TitleArt & { authors?: string[]; status: LibraryStatus | null })[];
    unavailable: MediaType[];
    creators?: {
      people: { id: string; name: string; knownFor: string | null; titles: string[] }[];
      authors: string[];
    };
  };
  /** The title search itself failed. */
  titlesFailed?: boolean;
  /** Members whose name or username contains the text. */
  people?: { username: string; name: string; picture?: string | null }[];
  universes?: { id: string; name: string; titles: unknown[] }[];
  /** The person's own lists and clubs, shown before anything is typed. */
  lists?: { id: string; name: string; itemCount: number }[];
  clubs?: { id: string; name: string; memberCount: number }[];
  /** Lists and clubs, anyone's the person may see, whose name contains the text. */
  foundLists?: { id: string; name: string; owner: string; mine: boolean }[];
  foundClubs?: { id: string; name: string; memberCount: number }[];
  /** What the person is partway through, most recently touched first. */
  underWay?: (TitleArt & { progress: LibraryEntry["progress"] })[];
};

const TITLES_SHOWN = 7;
const RESUME_SHOWN = 4;
const CREATORS_SHOWN = 4;
const PEOPLE_SHOWN = 5;

const titleKey = (title: TitleArt) => `title:${title.type}:${title.providerId}`;

/** "Movies and TV": the media types a search could not cover, in words. */
function namesOf(types: MediaType[]): string {
  const names = types.map((type) => MEDIA[type].label);
  const last = names.pop();
  return names.length > 0 ? `${names.join(", ")} and ${last}` : `${last}`;
}

/**
 * What the palette lists for the text typed so far. With nothing typed: what the person has
 * under way, and their lists and clubs. With text: matching titles, creators, people, lists,
 * clubs, and youniverses, and last the rows that take the text to the full search for titles or
 * for people. A group with nothing in it is left out.
 */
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
        lead: { kind: "person", username: person.name, name: person.name },
        name: person.name,
        sub: [tradeOf(person.knownFor), person.titles.slice(0, 2).join(", ")]
          .filter(Boolean)
          .join(" · "),
      }),
    ),
    ...authors.map(
      (author): PaletteItem => ({
        key: `author:${author}`,
        href: authorPath(author),
        lead: { kind: "person", username: author, name: author },
        name: author,
        sub: "Author",
      }),
    ),
  ];
  const unavailable = sources.titles?.unavailable ?? [];
  const titlesNote = sources.titlesFailed
    ? "Titles could not be searched right now. Try again in a minute."
    : unavailable.length > 0
      ? `${namesOf(unavailable)} could not be searched right now.`
      : undefined;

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
      label: "People",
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
    {
      label: null,
      items: [
        {
          key: "search",
          href: searchPath(query),
          lead: { kind: "icon" as const, icon: "search" as const },
          name: `Titles and creators for “${query}”`,
          sub: "Movies, shows, games, books, and creators",
        },
        {
          key: "people",
          href: `/people?q=${encodeURIComponent(query.slice(0, 50))}`,
          lead: { kind: "icon" as const, icon: "user" as const },
          name: `Users named “${query}”`,
          sub: "By name or username",
        },
      ],
    },
  ].filter(shown);
}
