import type { LibraryStatus, MediaType, Visibility } from "@yousiverse/db/schema";

export const STATUS_LABELS: Record<LibraryStatus, string> = {
  want: "Want",
  in_progress: "In progress",
  finished: "Finished",
  dropped: "Didn't finish",
};

export const LIBRARY_STATUSES = Object.keys(STATUS_LABELS) as LibraryStatus[];

export const SHELF_ORDER: LibraryStatus[] = ["in_progress", "want", "finished", "dropped"];

const VERBS: Record<MediaType, Record<LibraryStatus, string>> = {
  movie: {
    want: "Want to watch",
    in_progress: "Watching",
    finished: "Watched",
    dropped: "Didn't finish",
  },
  tv: {
    want: "Want to watch",
    in_progress: "Watching",
    finished: "Finished",
    dropped: "Didn't finish",
  },
  game: {
    want: "Want to play",
    in_progress: "Playing",
    finished: "Finished",
    dropped: "Didn't finish",
  },
  book: {
    want: "Want to read",
    in_progress: "Reading",
    finished: "Read",
    dropped: "Didn't finish",
  },
};

export function statusLabel(status: LibraryStatus, type: MediaType): string {
  return VERBS[type][status];
}

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  public: "Everyone",
  friends: "Friends",
  private: "Only you",
};

export function formatRating(quarterPoints: number): string {
  return String(quarterPoints / 4);
}

export const MAX_RATING = 40;

export const genreSlug = (genre: string) => genre.toLowerCase().replaceAll(" ", "-");

export const ERAS = [
  { slug: "2020s", label: "2020s", from: 2020, to: 2029 },
  { slug: "2010s", label: "2010s", from: 2010, to: 2019 },
  { slug: "2000s", label: "2000s", from: 2000, to: 2009 },
  { slug: "1990s", label: "1990s", from: 1990, to: 1999 },
  { slug: "older", label: "Before 1990", from: 0, to: 1989 },
] as const;
export type Era = (typeof ERAS)[number]["slug"];
export const ERA_SLUGS = ERAS.map((era) => era.slug) as [Era, ...Era[]];

export function isEra(value: unknown): value is Era {
  return ERA_SLUGS.includes(value as Era);
}

export function inEra(releaseYear: number | null | undefined, slug: Era | undefined): boolean {
  if (!slug) return true;
  const era = ERAS.find((each) => each.slug === slug);
  return Boolean(era && releaseYear && releaseYear >= era.from && releaseYear <= era.to);
}
