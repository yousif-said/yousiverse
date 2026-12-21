import type { RouterOutputs } from "@yousiverse/api";
import { daysBetween } from "./days";

export type HomeSummary = RouterOutputs["home"]["summary"];
export type ComingUpEntry = HomeSummary["comingUp"][number];
export type ActivityItem = HomeSummary["activity"][number];

const format = (isoDate: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

export function longDay(isoDate: string): string {
  return format(isoDate, { weekday: "long", month: "long", day: "numeric" });
}

export function weekdayDate(isoDate: string): string {
  return format(isoDate, { weekday: "short", month: "short", day: "numeric" });
}

export function dayAndCountdown(today: string, isoDate: string): string {
  const days = daysBetween(today, isoDate);
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return `${weekdayDate(isoDate)} · ${when}`;
}

const usHour = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  hourCycle: "h23",
  timeZone: "America/New_York",
});

export function greeting(name: string, now = new Date()): string {
  const hour = Number(usHour.format(now));
  const timeOfDay =
    hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : "evening";
  const [firstName] = name.trim().split(/\s+/);
  return firstName ? `Good ${timeOfDay}, ${firstName}.` : `Good ${timeOfDay}.`;
}

export function episodeLabel(seasonNumber: number, episodeNumber: number): string {
  const season = seasonNumber === 0 ? "Specials" : `Season ${seasonNumber}`;
  return `${season}, episode ${episodeNumber}`;
}

export function wallColumns<Title>(titles: Title[], columns: number): Title[][] {
  const result: Title[][] = Array.from({ length: columns }, () => []);
  titles.forEach((title, index) => {
    const round = Math.floor(index / columns);
    result[(index + round) % columns]?.push(title);
  });
  return result;
}
