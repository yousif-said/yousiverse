const usDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today in the US, whatever the phone's own time zone is. */
export function usToday(now = new Date()): string {
  const [month, day, year] = usDate.format(now).split("/");
  return `${year}-${month}-${day}`;
}

const format = (isoDate: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

export const shortDate = (isoDate: string) => format(isoDate, { month: "short", day: "numeric" });

export function dayHeading(isoDate: string, today: string): string {
  if (isoDate === today) return "Today";
  return format(isoDate, { weekday: "long", month: "long", day: "numeric" });
}
