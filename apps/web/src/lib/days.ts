import { usToday } from "@yousiverse/api/dates";

export { usToday };

const asDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
const format = (isoDate: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(asDate(isoDate));

export function dayOf(moment: Date): string {
  return usToday(moment);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);
}

export function isUnreleased(releaseDate: string | null | undefined, today = usToday()): boolean {
  return Boolean(releaseDate && releaseDate > today);
}

export function shortDate(isoDate: string): string {
  return format(isoDate, { month: "short", day: "numeric" });
}

export function weekdayName(isoDate: string): string {
  return format(isoDate, { weekday: "long" });
}

export function agoLabel(isoDate: string, today = usToday()): string {
  const days = daysBetween(isoDate, today);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return weekdayName(isoDate);
  return isoDate.slice(0, 4) === today.slice(0, 4)
    ? shortDate(isoDate)
    : format(isoDate, { month: "short", day: "numeric", year: "numeric" });
}

export function untilLabel(isoDate: string, today = usToday()): string {
  const days = daysBetween(today, isoDate);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 7) return weekdayName(isoDate);
  return `In ${days} days`;
}

export function midSentence(label: string): string {
  return label.replace(/^(Today|Tomorrow|Yesterday|In)\b/, (word) => word.toLowerCase());
}
