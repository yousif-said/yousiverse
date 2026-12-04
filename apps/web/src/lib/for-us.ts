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

/** The address of For us with these friends chosen. */
export function forUsPath(usernames: string[]): string {
  return usernames.length > 0 ? `/for-us?with=${usernames.join(",")}` : "/for-us";
}

/** The address after one friend is added to the group, or taken out of it. */
export function withToggled(chosen: string[], username: string): string {
  return forUsPath(
    chosen.includes(username)
      ? chosen.filter((other) => other !== username)
      : [...chosen, username],
  );
}

/** "ada", "ada and grace", "ada, grace, and linus". */
export function namesOf(usernames: string[]): string {
  return new Intl.ListFormat("en-US", { type: "conjunction" }).format(usernames);
}

/** Who wants a title, in the words under it: "All of you want it", "You and grace want it". */
export function wantedByLabel(wantedBy: string[], everyone: boolean, viewer: string): string {
  if (everyone) return wantedBy.length === 2 ? "You both want it" : "All of you want it";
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
