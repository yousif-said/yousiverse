import type { RouterOutputs } from "@yousiverse/api";
import type { LibraryStatus } from "./library";

export type LinkSuggestion = RouterOutputs["links"]["suggestions"]["pending"][number];
export type LinkKind = LinkSuggestion["kind"];

export type Universe = RouterOutputs["links"]["universe"];
export type UniverseSummary = RouterOutputs["links"]["universes"][number];
export type UniverseTitle = Universe["titles"][number];
export type UniverseLink = Universe["links"][number];

export const LINK_PHRASES: Record<LinkKind, string> = {
  adaptation_of: "is based on",
  sequel_of: "is a sequel to",
  same_franchise: "is in the same franchise as",
};

export const LINK_KINDS = Object.keys(LINK_PHRASES) as LinkKind[];

export function isLinkKind(value: unknown): value is LinkKind {
  return LINK_KINDS.includes(value as LinkKind);
}

export function suggestionSides<Title, Target>(suggestion: {
  reversed: boolean;
  title: Title;
  target: Target;
}): [Title | Target, Title | Target] {
  return suggestion.reversed
    ? [suggestion.target, suggestion.title]
    : [suggestion.title, suggestion.target];
}

export function universePath(id: string): string {
  return `/youniverses/${encodeURIComponent(id)}`;
}

export function universeTitle(name: string): string {
  return /^the\s/i.test(name) ? `${name} Youniverse` : `The ${name} Youniverse`;
}

export const RELATIONS = [
  "Based on",
  "Adapted as",
  "Before this",
  "After this",
  "Same Youniverse",
] as const;
export type Relation = (typeof RELATIONS)[number];

type Link = Pick<UniverseLink, "fromMediaId" | "toMediaId" | "kind">;

export function relationTo(links: Link[], here: string, other: string): Relation {
  for (const { fromMediaId, toMediaId, kind } of links) {
    if (kind === "same_franchise") continue;

    if (fromMediaId === here && toMediaId === other) {
      return kind === "adaptation_of" ? "Based on" : "Before this";
    }
    if (fromMediaId === other && toMediaId === here) {
      return kind === "adaptation_of" ? "Adapted as" : "After this";
    }
  }
  return "Same Youniverse";
}

export function directRelations<Title extends { mediaId: string }>(
  links: Link[],
  titles: Title[],
  here: string,
): { relation: Relation; titles: Title[] }[] {
  const linked = new Set(
    links.flatMap(({ fromMediaId, toMediaId }) =>
      fromMediaId === here ? toMediaId : toMediaId === here ? fromMediaId : [],
    ),
  );
  const neighbors = titles.filter((title) => linked.has(title.mediaId));
  return RELATIONS.map((relation) => ({
    relation,
    titles: neighbors.filter((title) => relationTo(links, here, title.mediaId) === relation),
  })).filter((group) => group.titles.length > 0);
}

export function universeProgress(
  titles: { mediaId: string }[],
  status: Map<string, LibraryStatus>,
): { total: number; finished: number; started: number; wanted: number } {
  const count = (wanted: LibraryStatus) =>
    titles.filter((title) => status.get(title.mediaId) === wanted).length;
  return {
    total: titles.length,
    finished: count("finished"),
    started: count("in_progress"),
    wanted: count("want"),
  };
}

type Colored = { artSaturation: number | null; backdropUrl: string | null };

export function tileLead<Title extends Colored>(titles: Title[]): Title | undefined {
  return titles.find((title) => (title.artSaturation ?? 0) > 30) ?? titles[0];
}

export function pageLead<Title extends Colored>(titles: Title[]): Title | undefined {
  return (
    titles.find((title) => title.backdropUrl && (title.artSaturation ?? 0) > 40) ??
    titles.find((title) => title.backdropUrl) ??
    titles[0]
  );
}
