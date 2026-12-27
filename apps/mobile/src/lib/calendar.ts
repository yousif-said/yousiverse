import type { RouterOutputs } from "@yousiverse/api";

export type CalendarEntry = RouterOutputs["calendar"]["upcoming"]["entries"][number];

const UNNAMED_EPISODE = /^Episode \d+$/;

export function entryDetail(entry: CalendarEntry): string {
  if (entry.kind === "release") {
    if (entry.title.type === "movie") return "In theaters";
    return entry.platforms.length > 0 ? entry.platforms.slice(0, 3).join(", ") : "Release day";
  }
  const season = entry.seasonNumber === 0 ? "Specials" : `Season ${entry.seasonNumber}`;
  if (entry.count === 1) {
    const episode = `${season}, episode ${entry.firstEpisode}`;
    const named = entry.episodeName && !UNNAMED_EPISODE.test(entry.episodeName);
    return named ? `${episode} · ${entry.episodeName}` : episode;
  }
  return entry.lastEpisode === null
    ? `${entry.count} episodes`
    : `${season}, episodes ${entry.firstEpisode} to ${entry.lastEpisode}`;
}

export function byDay(entries: CalendarEntry[]): { date: string; entries: CalendarEntry[] }[] {
  const days: { date: string; entries: CalendarEntry[] }[] = [];
  for (const entry of entries) {
    const day = days.at(-1);
    if (day?.date === entry.date) day.entries.push(entry);
    else days.push({ date: entry.date, entries: [entry] });
  }
  return days;
}
