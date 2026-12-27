import type { Era } from "@yousiverse/api/words";

export const MAX_FRIENDS = 5;

export function chosenFrom(value: string | string[] | undefined): string[] {
  const named = (typeof value === "string" ? value : "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(named)].slice(0, MAX_FRIENDS);
}

export const withMeFrom = (value: string | string[] | undefined) => value !== "0";

export type ForUsPart = "suggested" | "wanted";

export type ForUsFilters = {
  genre?: string;
  seen?: boolean;
  era?: Era;
  /** One of the page's two parts in full, a page at a time. */
  all?: ForUsPart;
  page?: number;
};

export const partFrom = (value: string | string[] | undefined): ForUsPart | undefined =>
  value === "suggested" || value === "wanted" ? value : undefined;

export const seenFrom = (value: string | string[] | undefined) => value === "1";

export function forUsPath(
  usernames: string[],
  withMe = true,
  { genre, seen, era, all, page = 1 }: ForUsFilters = {},
): string {
  const parts = [
    ...(usernames.length > 0 ? [`with=${usernames.join(",")}`] : []),
    ...(withMe ? [] : ["me=0"]),
    ...(genre ? [`genre=${genre}`] : []),
    ...(seen ? ["seen=1"] : []),
    ...(era ? [`era=${era}`] : []),
    ...(all ? [`show=${all}`] : []),
    ...(all && page > 1 ? [`page=${page}`] : []),
  ];
  return parts.length > 0 ? `/for-us?${parts.join("&")}` : "/for-us";
}

export function withToggled(
  chosen: string[],
  username: string,
  withMe = true,
  filters: ForUsFilters = {},
): string {
  return forUsPath(
    chosen.includes(username)
      ? chosen.filter((other) => other !== username)
      : [...chosen, username],
    withMe,
    filters,
  );
}

export function namesOf(usernames: string[]): string {
  return new Intl.ListFormat("en-US", { type: "conjunction" }).format(usernames);
}

export function wantedByLabel(wantedBy: string[], everyone: boolean, viewer: string): string {
  if (everyone && wantedBy.includes(viewer)) {
    return wantedBy.length === 2 ? "You both want it" : "All of you want it";
  }
  if (everyone && wantedBy.length > 1) {
    return wantedBy.length === 2 ? "They both want it" : "They all want it";
  }
  const others = wantedBy.filter((username) => username !== viewer);
  const names = wantedBy.includes(viewer) ? ["You", ...others] : others;
  const wants = names.length === 1 && names[0] !== "You" ? "wants" : "want";
  return `${namesOf(names)} ${wants} it`;
}

export function alreadyLabel(
  { finishedBy, droppedBy }: { finishedBy: string[]; droppedBy: string[] },
  viewer: string,
): string {
  const named = (usernames: string[]) =>
    namesOf(usernames.map((username) => (username === viewer ? "you" : username)));
  const said = [
    finishedBy.length > 0 && `${named(finishedBy)} finished it`,
    droppedBy.length > 0 && `${named(droppedBy)} didn't finish it`,
  ].filter((part) => part !== false);
  const label = said.join(" and ");
  return label.startsWith("you ") ? `You${label.slice(3)}` : label;
}
