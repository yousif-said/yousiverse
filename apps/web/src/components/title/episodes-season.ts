type Season = { seasonNumber: number; episodes: { airDate: string | null }[] };

export function hasAired(episode: { airDate: string | null }, today: string): boolean {
  return episode.airDate !== null && episode.airDate <= today;
}

export const seasonLabel = (seasonNumber: number) =>
  seasonNumber === 0 ? "Specials" : `Season ${seasonNumber}`;

/** The numbered seasons with something out: those a person can rate and rank. */
export function seasonsOut<S extends Season>(seasons: S[], today: string): S[] {
  return seasons.filter(
    ({ seasonNumber, episodes }) =>
      seasonNumber > 0 && episodes.some((episode) => hasAired(episode, today)),
  );
}

/** A person's order first, then the seasons they have not placed. */
export function inRankOrder<S extends { id: string }>(
  seasons: S[],
  ranking: string[],
): { season: S; place: number | null }[] {
  const byId = new Map(seasons.map((season) => [season.id, season]));
  const placed = ranking.flatMap((id) => byId.get(id) ?? []);
  const rest = seasons.filter(({ id }) => !ranking.includes(id));
  return [
    ...placed.map((season, index) => ({ season, place: index + 1 })),
    ...rest.map((season) => ({ season, place: null })),
  ];
}

/** Where a first ranking starts: the seasons already rated, best first. */
export function rankedByRating(seasons: { id: string; rating: number | null }[]): string[] {
  return seasons
    .filter(({ rating }) => rating !== null)
    .sort((one, other) => (other.rating ?? 0) - (one.rating ?? 0))
    .map(({ id }) => id);
}

export function seasonsToShow<S extends Season>(seasons: S[], asked: number | undefined): S[] {
  const shown = seasons.filter(
    ({ seasonNumber, episodes }) => episodes.length > 0 || seasonNumber === asked,
  );
  return [
    ...shown.filter(({ seasonNumber }) => seasonNumber > 0),
    ...shown.filter(({ seasonNumber }) => seasonNumber === 0),
  ];
}

type Choice = {
  asked: number | undefined;
  upTo: number | undefined;
  today: string;
};

export function openingSeason<S extends Season>(
  seasons: S[],
  { asked, upTo, today }: Choice,
): S | undefined {
  const numbered = seasons.filter(({ seasonNumber }) => seasonNumber > 0);
  return (
    seasons.find(({ seasonNumber }) => seasonNumber === asked) ??
    numbered.find(({ seasonNumber }) => seasonNumber === upTo) ??
    numbered
      .filter(({ episodes }) => episodes.some((episode) => hasAired(episode, today)))
      .at(-1) ??
    seasons[0]
  );
}
