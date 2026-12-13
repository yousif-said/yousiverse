import type { RouterOutputs } from "@yousiverse/api";
import { addDays } from "@yousiverse/api/dates";
import type { MediaType } from "./media";

export type CalendarEntry = RouterOutputs["calendar"]["upcoming"]["entries"][number];
export type CalendarDay = { date: string; entries: CalendarEntry[] };

export type CalendarWeek = { name: string; days: CalendarDay[] };
export type MonthGrid = {
  name: string;
  year: number;

  leading: number;
  days: string[];
};

const asDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
const format = (isoDate: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(asDate(isoDate));

export const shortWeekday = (isoDate: string) => format(isoDate, { weekday: "short" });

export const monthAndDay = (isoDate: string) => format(isoDate, { month: "long", day: "numeric" });
const monthName = (isoDate: string) => format(isoDate, { month: "long" });

export const dayOfMonth = (isoDate: string) => Number(isoDate.slice(8));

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

export function byWeek(entries: CalendarEntry[], today: string): CalendarWeek[] {
  const endOfWeek = addDays(today, (7 - asDate(today).getUTCDay()) % 7);
  const endOfNext = addDays(endOfWeek, 7);
  const nameOf = (date: string) => {
    if (date <= endOfWeek) return "This week";
    return date <= endOfNext ? "Next week" : monthName(date);
  };

  const weeks: CalendarWeek[] = [];
  for (const entry of entries) {
    const name = nameOf(entry.date);
    let week = weeks.at(-1);
    if (week?.name !== name) {
      week = { name, days: [] };
      weeks.push(week);
    }
    const day = week.days.at(-1);
    if (day?.date === entry.date) day.entries.push(entry);
    else week.days.push({ date: entry.date, entries: [entry] });
  }
  return weeks;
}

export function monthGrids(from: string, until: string): MonthGrid[] {
  const grids: MonthGrid[] = [];
  let first = `${from.slice(0, 7)}-01`;
  while (first <= until) {
    const start = asDate(first);
    const year = start.getUTCFullYear();
    const length = new Date(Date.UTC(year, start.getUTCMonth() + 1, 0)).getUTCDate();
    const firstOfMonth = first;
    grids.push({
      name: monthName(first),
      year,
      leading: start.getUTCDay(),
      days: Array.from({ length }, (_, index) => addDays(firstOfMonth, index)),
    });
    first = addDays(first, length);
  }
  return grids;
}

export function calendarPath(type?: MediaType): string {
  return type ? `/calendar?type=${type}` : "/calendar";
}
