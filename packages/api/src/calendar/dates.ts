const usDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });

export function usToday(now = new Date()): string {
  return usDate.format(now);
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
