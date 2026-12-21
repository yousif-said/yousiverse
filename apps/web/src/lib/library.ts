import type { RouterOutputs } from "@yousiverse/api";
import { LIBRARY_STATUSES, SHELF_ORDER, STATUS_LABELS, statusLabel } from "@yousiverse/api/words";
import type { IconName } from "@/components/ui/icon";
import type { MediaType } from "./media";

type Entry = NonNullable<RouterOutputs["library"]["entry"]>;
export type LibraryStatus = Entry["status"];
export type LibraryEntry = Entry;

export { LIBRARY_STATUSES, SHELF_ORDER, STATUS_LABELS, statusLabel };

export function isLibraryStatus(value: unknown): value is LibraryStatus {
  return LIBRARY_STATUSES.includes(value as LibraryStatus);
}

export function statusesFor(unreleased: boolean, current?: LibraryStatus | null): LibraryStatus[] {
  return LIBRARY_STATUSES.filter(
    (status) => status !== "finished" || !unreleased || current === "finished",
  );
}

export const STATUS_ICONS: Record<LibraryStatus, IconName> = {
  want: "bookmark",
  in_progress: "play",
  finished: "check",
  dropped: "x",
};

const ACTIVITY: Record<MediaType, Record<LibraryStatus, string>> = {
  movie: {
    want: "wants to watch",
    in_progress: "is watching",
    finished: "watched",
    dropped: "stopped watching",
  },
  tv: {
    want: "wants to watch",
    in_progress: "is watching",
    finished: "finished",
    dropped: "stopped watching",
  },
  game: {
    want: "wants to play",
    in_progress: "is playing",
    finished: "finished",
    dropped: "stopped playing",
  },
  book: {
    want: "wants to read",
    in_progress: "is reading",
    finished: "finished",
    dropped: "stopped reading",
  },
};

export function activityPhrase(status: LibraryStatus, type: MediaType): string {
  return ACTIVITY[type][status];
}

export function libraryPath(type?: MediaType, status?: LibraryStatus): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  return params.size > 0 ? `/library?${params}` : "/library";
}
