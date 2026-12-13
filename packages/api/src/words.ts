import type { LibraryStatus, MediaType, Visibility } from "@yousiverse/db/schema";

/**
 * The words the interface uses for what the API stores, shared by the web app and the phone
 * app so a status or a rating reads the same in both. Nothing here touches the server: only
 * types are imported.
 */

/** Status names for a library holding every type of title together. */
export const STATUS_LABELS: Record<LibraryStatus, string> = {
  want: "Want",
  in_progress: "In progress",
  finished: "Finished",
  dropped: "Didn't finish",
};

export const LIBRARY_STATUSES = Object.keys(STATUS_LABELS) as LibraryStatus[];

/** The order shelves and boards show statuses in: what is under way, what is next, what is done. */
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

/** A status in the words that fit one type of title: "Want to read", "Playing", "Watched". */
export function statusLabel(status: LibraryStatus, type: MediaType): string {
  return VERBS[type][status];
}

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  public: "Everyone",
  friends: "Friends",
  private: "Only you",
};

/** Ratings are stored in quarter points: 33 is shown as "8.25", 32 as "8". */
export function formatRating(quarterPoints: number): string {
  return String(quarterPoints / 4);
}

/** The highest rating, in quarter points: 10. */
export const MAX_RATING = 40;

/** A genre's name as it is written in an address: "Science fiction" is "science-fiction". */
export const genreSlug = (genre: string) => genre.toLowerCase().replaceAll(" ", "-");
