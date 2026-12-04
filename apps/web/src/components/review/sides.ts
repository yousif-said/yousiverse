// Relative paths, because the unit tests load this file and Vitest has no "@/" alias here.
import { type LinkKind, suggestionSides } from "../../lib/links";
import { MEDIA } from "../../lib/media";
import type { TitleArt } from "../../lib/titles";

/**
 * One end of a link. Only its name, medium, and page are certain: a suggestion's target may not
 * be in the catalog yet, so the artwork is drawn from whatever else is known.
 */
export type Side = Pick<TitleArt, "type" | "providerId" | "title"> &
  Partial<Omit<TitleArt, "type" | "providerId" | "title">>;

/** "The Matrix (movie, 1999)", for telling apart titles that share a name. */
export function sideLabel(side: Side): string {
  const kind = side.type === "tv" ? MEDIA.tv.singular : MEDIA[side.type].singular.toLowerCase();
  return `${side.title} (${kind}${side.releaseYear ? `, ${side.releaseYear}` : ""})`;
}

/** What the queue says between two titles, read from the original to what came of it. */
export const QUEUE_RELATIONS: Record<LinkKind, string> = {
  adaptation_of: "was adapted as",
  sequel_of: "is followed by",
  same_franchise: "shares a Youniverse with",
};

type Joining = { franchise: string | null; joins: { name: string }[]; adds: string | null };

/** Which Youniverse a suggestion is about: one its titles are in, or the one Wikidata names. */
export function youniverseOf({ franchise, joins }: Joining): string {
  const named = joins.map((universe) => universe.name).join(" and ");
  return named || franchise || "A new Youniverse";
}

/** What approving a suggestion does to the Youniverses, in a few words. */
export function approvingDoes({ joins, adds }: Joining): string {
  if (joins.length === 2) return "Approving joins these two Youniverses into one.";
  if (adds) return `Approving adds “${adds}” to it.`;
  if (joins.length === 1) return "Both are in it already. Approving adds a line between them.";
  return "Approving starts this Youniverse with these two titles.";
}

/**
 * A suggestion's two titles in the order the queue reads them. A link is stored from the newer
 * work to its source ("is a sequel of"), and the queue shows the source first.
 */
export function queueOrder<Title extends Side, Target extends Side>(suggestion: {
  kind: LinkKind;
  reversed: boolean;
  title: Title;
  target: Target;
}): [Title | Target, Title | Target] {
  const [from, to] = suggestionSides(suggestion);
  return suggestion.kind === "same_franchise" ? [from, to] : [to, from];
}
