import { imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import Link from "next/link";
import { Average, Score } from "@/components/media/score";
import { SectionHead } from "@/components/ui/section-head";
import { untilLabel, usToday } from "@/lib/days";
import { formatDate, formatRuntime, pluralize } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";
import { RatingInDialog } from "./episode-rating";
import { hasAired, openingSeason, seasonLabel, seasonsOut, seasonsToShow } from "./episodes-season";
import { RankSeasonsButton } from "./rank-seasons";

type Props = {
  show: { mediaId: string; providerId: string; title: string };
  season?: number;
  linkTo?: "show" | "season";
};

export async function Episodes({ show, season, linkTo = "show" }: Props) {
  const queryClient = getQueryClient();
  const { mediaId } = show;
  const [stored, ratings, seasonRatings, ranking, entry] = await Promise.all([
    queryClient.fetchQuery(trpc.media.episodes.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.ratings.forShow.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.ratings.forSeasons.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.ratings.seasonRanking.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.library.entry.queryOptions({ mediaId })),
  ]);

  const today = usToday();
  const seasons = seasonsToShow(stored, season);
  const selected = openingSeason(seasons, {
    asked: season,
    upTo: entry?.progress?.kind === "episodes" ? entry.progress.next?.seasonNumber : undefined,
    today,
  });
  if (!selected) return null;

  const showPath = mediaPath("tv", show.providerId);
  const seasonPath = (seasonNumber: number) =>
    linkTo === "show"
      ? `${showPath}?season=${seasonNumber}`
      : `${showPath}/seasons/${seasonNumber}`;
  const ratingOf = new Map(ratings.map((rating) => [rating.episodeId, rating]));
  const counted = seasons.filter(
    ({ seasonNumber, episodes }) => seasonNumber > 0 && episodes.length > 0,
  );
  const episodeCount = counted.reduce((count, { episodes }) => count + episodes.length, 0);
  const hasStills = selected.episodes.some((episode) => episode.stillUrl);
  const seasonOut = selected.episodes.some((episode) => hasAired(episode, today));
  const seasonName = seasonLabel(selected.seasonNumber);
  const seasonRatingOf = new Map(seasonRatings.map((rating) => [rating.seasonId, rating]));
  const seasonRating = seasonOut
    ? (seasonRatingOf.get(selected.id) ?? { average: null, mine: null })
    : null;
  const rankable = seasonsOut(stored, today);
  const place = ranking.indexOf(selected.id) + 1;
  const stayAt = linkTo === "show" ? seasonPath(selected.seasonNumber) : undefined;

  return (
    <section aria-labelledby="episodes-h">
      <SectionHead
        title="Seasons & episodes"
        id="episodes-h"
        sub={`${pluralize(counted.length, "season")} · ${pluralize(episodeCount, "episode")}`}
        action={
          rankable.length > 1 && (
            <RankSeasonsButton
              show={show}
              ranking={ranking}
              seasons={rankable.map(({ id, seasonNumber }) => ({
                id,
                name: seasonLabel(seasonNumber),
                rating: seasonRatingOf.get(id)?.mine ?? null,
              }))}
            />
          )
        }
      />

      <nav className="season-cards" aria-label="Seasons">
        {seasons.map(({ id, seasonNumber, episodes }) => {
          const active = seasonNumber === selected.seasonNumber;
          const summary = seasonRatingOf.get(id);
          return (
            <Link
              key={seasonNumber}
              href={seasonPath(seasonNumber)}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={cn("season-card", active && "is-active")}
            >
              <div className="season-card__top">
                <span className="season-card__name">{seasonLabel(seasonNumber)}</span>
                {summary?.mine != null && <Score value={summary.mine} />}
              </div>
              <span className="season-card__meta">{pluralize(episodes.length, "ep")}</span>
            </Link>
          );
        })}
      </nav>

      {seasonRating && (
        <div className="season-head season-head--card">
          <div>
            <div className="season-head__name">{seasonName}</div>
            <div className="ep__sub">
              <span>{pluralize(selected.episodes.length, "episode")}</span>
              {place > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Number {place} in your ranking</span>
                </>
              )}
              {seasonRating.average !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <Average value={seasonRating.average} of="Community" />
                </>
              )}
            </div>
          </div>
          <RatingInDialog
            target={{ seasonId: selected.id }}
            name={seasonName}
            place={show.title}
            stayAt={stayAt}
          >
            {seasonRating.mine != null ? (
              <button type="button" className="btn btn--soft btn--sm season-head__rated">
                <span aria-hidden="true">Your rating</span>
                <Score value={seasonRating.mine} />
                <span className="sr-only">, change your rating of {seasonName.toLowerCase()}</span>
              </button>
            ) : (
              <button type="button" className="btn btn--soft btn--sm">
                Rate {seasonName.toLowerCase()}
              </button>
            )}
          </RatingInDialog>
        </div>
      )}

      {selected.episodes.length === 0 ? (
        <div className="empty">
          <p>No episodes announced yet</p>
        </div>
      ) : (
        <ol className="eps">
          {selected.episodes.map((episode) => {
            const { episodeNumber } = episode;
            const href = `${showPath}/seasons/${selected.seasonNumber}/episodes/${episodeNumber}`;
            const rating = ratingOf.get(episode.id);
            const out = hasAired(episode, today);
            const hasRuntime = episode.runtimeMinutes !== null && episode.runtimeMinutes > 0;
            return (
              <li key={episode.id} className={cn("ep", !hasStills && "ep--plain")}>
                <span className="ep__n ep__n--pill" aria-hidden="true">
                  E{episodeNumber}
                </span>
                {hasStills && (
                  <Link
                    className="ep__still"
                    href={href}
                    tabIndex={-1}
                    aria-hidden="true"
                    prefetch={false}
                  >
                    {episode.stillUrl && (
                      // biome-ignore lint/performance/noImgElement: provider CDNs serve sized images.
                      <img src={imageAt(episode.stillUrl, "medium")} alt="" loading="lazy" />
                    )}
                  </Link>
                )}
                <div className="min-w-0">
                  <h3>
                    <Link className="ep__name" href={href}>
                      <span className="sr-only">Episode {episodeNumber}: </span>
                      {episode.name}
                    </Link>
                  </h3>
                  <div className="ep__sub ep__sub--sep">
                    {episode.airDate ? (
                      <span className="mono">{formatDate(episode.airDate)}</span>
                    ) : (
                      <span>TBA</span>
                    )}
                    {hasRuntime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="mono">{formatRuntime(episode.runtimeMinutes ?? 0)}</span>
                      </>
                    )}
                    {out && rating?.average != null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <Average value={rating.average} />
                      </>
                    )}
                  </div>
                  {episode.overview && <p className="ep__text">{episode.overview}</p>}
                </div>
                <div className="ep__end">
                  {out ? (
                    <RatingInDialog
                      target={{ episodeId: episode.id }}
                      name={episode.name}
                      place={`${seasonName}, episode ${episodeNumber}`}
                      href={href}
                      stayAt={stayAt}
                    >
                      {rating?.mine != null ? (
                        <button type="button" className="btn btn--soft btn--sm ep__rated">
                          <Score value={rating.mine} />
                          <span className="sr-only">
                            , change your rating of episode {episodeNumber}
                          </span>
                        </button>
                      ) : (
                        <button type="button" className="btn btn--sm btn--soft">
                          Rate<span className="sr-only"> episode {episodeNumber}</span>
                        </button>
                      )}
                    </RatingInDialog>
                  ) : (
                    <span className="chip chip--line">
                      {episode.airDate ? untilLabel(episode.airDate, today) : "TBA"}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
