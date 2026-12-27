import { type LinkKind, suggestionSides } from "../../lib/links";
import { MEDIA } from "../../lib/media";
import type { TitleArt } from "../../lib/titles";

export type Side = Pick<TitleArt, "type" | "providerId" | "title"> &
  Partial<Omit<TitleArt, "type" | "providerId" | "title">>;

export function sideLabel(side: Side): string {
  const kind = side.type === "tv" ? MEDIA.tv.singular : MEDIA[side.type].singular.toLowerCase();
  return `${side.title} (${kind}${side.releaseYear ? `, ${side.releaseYear}` : ""})`;
}

export const QUEUE_RELATIONS: Record<LinkKind, string> = {
  adaptation_of: "was adapted as",
  sequel_of: "is followed by",
  same_franchise: "shares a Youniverse with",
};

/** What the other title is to the one its suggestions are listed under. */
const TO_THE_TITLE: Record<LinkKind, { from: string; to: string }> = {
  adaptation_of: { from: "Based on it", to: "What it is based on" },
  sequel_of: { from: "Its sequel", to: "What came before it" },
  same_franchise: { from: "In the same franchise", to: "In the same franchise" },
};

export function relationToTitle({ kind, reversed }: { kind: LinkKind; reversed: boolean }): string {
  return TO_THE_TITLE[kind][reversed ? "from" : "to"];
}

/** One group for each stored title, in the order given, so it is shown once above what may join it. */
export function byTitle<Suggestion extends { title: Side }>(suggestions: Suggestion[]) {
  const groups = new Map<string, Suggestion[]>();
  for (const suggestion of suggestions) {
    const key = `${suggestion.title.type}:${suggestion.title.providerId}`;
    groups.set(key, [...(groups.get(key) ?? []), suggestion]);
  }
  return [...groups].map(([key, group]) => ({ key, suggestions: group }));
}

type Joining = { franchise: string | null; joins: { name: string }[]; adds: string | null };

export function youniverseOf({ franchise, joins }: Joining): string {
  const named = joins.map((universe) => universe.name).join(" and ");
  return named || franchise || "A new Youniverse";
}

export function approvingDoes({ joins, adds }: Joining): string {
  if (joins.length === 2) return "Approving joins these two Youniverses into one.";
  if (adds) return `Approving adds “${adds}” to it.`;
  if (joins.length === 1) return "Both are in it already. Approving adds a line between them.";
  return "Approving starts this Youniverse with these two titles.";
}

export function queueOrder<Title extends Side, Target extends Side>(suggestion: {
  kind: LinkKind;
  reversed: boolean;
  title: Title;
  target: Target;
}): [Title | Target, Title | Target] {
  const [from, to] = suggestionSides(suggestion);
  return suggestion.kind === "same_franchise" ? [from, to] : [to, from];
}
