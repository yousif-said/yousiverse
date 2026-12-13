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
