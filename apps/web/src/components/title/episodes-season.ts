type Season = { seasonNumber: number; episodes: { airDate: string | null }[] };

export function hasAired(episode: { airDate: string | null }, today: string): boolean {
  return episode.airDate !== null && episode.airDate <= today;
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
