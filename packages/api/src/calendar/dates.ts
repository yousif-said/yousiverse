const usDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });

export function usToday(now = new Date()): string {
  return usDate.format(now);
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

type Release = {
  releaseDate?: string | null;
  releaseYear?: number | null;
};

/** Known to come out later: a date, or a year, that is still ahead. */
export function isUnreleased(title: Release, today = usToday()): boolean {
  if (title.releaseDate) return title.releaseDate > today;
  return Boolean(title.releaseYear && title.releaseYear > Number(today.slice(0, 4)));
}

/** Shown as still to come: also a movie, show, or game nobody has given a date ("TBA"). */
export function isAwaited(title: Release & { type: string }, today = usToday()): boolean {
  const undated = !title.releaseDate && title.releaseYear === null && title.type !== "book";
  return undated || isUnreleased(title, today);
}
