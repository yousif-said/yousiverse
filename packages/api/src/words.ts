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

/** One decimal place, so an average is never mistaken for a person's own rating. */
export function formatAverage(quarterPoints: number | null): string {
  return quarterPoints === null ? "–" : (quarterPoints / 4).toFixed(1);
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

const LIKED_THING = {
  review: "your review",
  reply: "your reply",
  discussion: "your discussion",
  post: "your post",
} as const;

/** What a notification says about likes: how many and on what, never whose. */
export function likesLine({ kind, likes }: { kind: keyof typeof LIKED_THING; likes: number }) {
  return `${likes} ${likes === 1 ? "like" : "likes"} on ${LIKED_THING[kind]}`;
}

export type Verdict = { rated: boolean; review: { replies: number } | null };
export type Question = { title: string; body: string; confirm: string };

/** A rating and review outlive a rewatch; only wanting a title again starts over. */
export const keepsVerdict = (status: LibraryStatus) => status !== "want";

function whatGoes({ rated, review }: Verdict): string | null {
  if (review) {
    const replies =
      review.replies > 0 && `, along with ${review.replies === 1 ? "its reply" : "its replies"}`;
    return `Your rating and review will be deleted too${replies || ""}.`;
  }
  return rated ? "Your rating will be deleted too." : null;
}

/** What to ask before a title changes status or leaves the library (`next` null), if anything. */
export function questionBefore(
  from: LibraryStatus | null,
  next: LibraryStatus | null,
  type: MediaType,
  verdict: Verdict,
): Question | null {
  if (next === null) {
    const goes = whatGoes(verdict);
    if (!goes && from !== "finished") return null;
    return {
      title: "Remove from your library?",
      body: goes ?? "It will no longer count as finished.",
      confirm: "Remove",
    };
  }
  const label = statusLabel(next, type);
  if (keepsVerdict(next)) {
    if (from !== "finished" || next === "finished") return null;
    return {
      title: `Change to “${label}”?`,
      body: verdict.review
        ? "Your rating and review will stay."
        : verdict.rated
          ? "Your rating will stay."
          : "It will no longer count as finished.",
      confirm: "Change",
    };
  }
  const goes = whatGoes(verdict);
  if (!goes && from !== "finished") return null;
  return {
    title: `Change to “${label}”?`,
    body: goes ?? "It will no longer count as finished.",
    confirm: "Change",
  };
}

export type CrossReason = {
  matchKind: "universe" | "creator" | "taste";
  creatorName: string | null;
  sharedGenres: string[];
};

/** Why a title of another medium is suggested: "Same Youniverse", "From Frank Herbert", "Also mystery and crime". */
export function crossReason({ matchKind, creatorName, sharedGenres }: CrossReason): string {
  if (matchKind === "universe") return "Same Youniverse";
  if (matchKind === "creator") return creatorName ? `From ${creatorName}` : "Same creator";
  return `Also ${sharedGenres.join(" and ").toLowerCase()}`;
}

const TRADES: Record<string, string> = {
  Directing: "Director",
  Acting: "Actor",
  Writing: "Writer",
  Production: "Producer",
  Creator: "Creator",
  Author: "Author",
};

export function tradeOf(knownFor: string | null): string | null {
  return knownFor ? (TRADES[knownFor] ?? null) : null;
}

export function creatorLine(person: { knownFor: string | null; titles: string[] }): string {
  return [tradeOf(person.knownFor) ?? "Creator", person.titles.slice(0, 2).join(", ")]
    .filter(Boolean)
    .join(" · ");
}
