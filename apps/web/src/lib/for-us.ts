/** How many friends "For us" can be for. With the person themselves that is six people. */
export const MAX_FRIENDS = 5;

/** The friends named in the address (`?with=ada,grace`), in order, each once, at most five. */
export function chosenFrom(value: string | string[] | undefined): string[] {
  const named = (typeof value === "string" ? value : "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(named)].slice(0, MAX_FRIENDS);
}

/** Whether the person themselves is in the group: they are unless the address says `me=0`. */
export const withMeFrom = (value: string | string[] | undefined) => value !== "0";

/** What narrows For us besides who it is for: a genre, and whether what some have seen counts. */
export type ForUsFilters = { genre?: string; seen?: boolean };

/** Whether titles some of the group finished are included: only when the address says `seen=1`. */
export const seenFrom = (value: string | string[] | undefined) => value === "1";

/** The address of For us with these friends chosen, and the person themselves in it or not. */
export function forUsPath(
  usernames: string[],
  withMe = true,
  { genre, seen }: ForUsFilters = {},
): string {
  const parts = [
    ...(usernames.length > 0 ? [`with=${usernames.join(",")}`] : []),
    ...(withMe ? [] : ["me=0"]),
    ...(genre ? [`genre=${genre}`] : []),
    ...(seen ? ["seen=1"] : []),
  ];
  return parts.length > 0 ? `/for-us?${parts.join("&")}` : "/for-us";
}

/** The address after one friend is added to the group, or taken out of it. */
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

/** "ada", "ada and grace", "ada, grace, and linus". */
export function namesOf(usernames: string[]): string {
  return new Intl.ListFormat("en-US", { type: "conjunction" }).format(usernames);
}

/**
 * Who wants a title, in the words under it: "All of you want it", "You and grace want it", or
 * "They both want it" when the viewer is not one of the group.
 */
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

/** Who has been through a title already: "ada finished it", "You finished it and grace didn't finish it". */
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
