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
import { hasAired, openingSeason, seasonsToShow } from "./episodes-season";

type Props = {
  show: { mediaId: string; providerId: string; title: string };
  season?: number;
  linkTo?: "show" | "season";
};

const seasonLabel = (seasonNumber: number) =>
  seasonNumber === 0 ? "Specials" : `Season ${seasonNumber}`;

export async function Episodes({ show, season, linkTo = "show" }: Props) {
  const queryClient = getQueryClient();
  const { mediaId } = show;
  const [stored, ratings, entry] = await Promise.all([
    queryClient.fetchQuery(trpc.media.episodes.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.ratings.forShow.queryOptions({ mediaId })),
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
  const seasonSummaries = await Promise.all(
    seasons.map(async (each) => {
      const out = each.episodes.some((ep) => hasAired(ep, today));
      if (!out) return { id: each.id, summary: null };
      const summary = await queryClient.fetchQuery(
        trpc.ratings.summary.queryOptions({ target: { seasonId: each.id } }),
      );
      return { id: each.id, summary };
    }),
  );
  const summaryById = new Map(seasonSummaries.map((item) => [item.id, item.summary]));
  const seasonRating = seasonOut ? (summaryById.get(selected.id) ?? null) : null;
  const stayAt = linkTo === "show" ? seasonPath(selected.seasonNumber) : undefined;

  return (
    <section aria-labelledby="episodes-h">
      <SectionHead
        title="Seasons & episodes"
        id="episodes-h"
        sub={`${pluralize(counted.length, "season")} · ${pluralize(episodeCount, "episode")}`}
      />

      <nav className="season-cards" aria-label="Seasons">
        {seasons.map(({ id, seasonNumber, episodes }) => {
          const active = seasonNumber === selected.seasonNumber;
          const summary = summaryById.get(id);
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
              {seasonRating.average !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <Average value={seasonRating.average} of="Community average" />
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
              <button
                type="button"
                className="btn btn--soft btn--sm season-head__rated"
                aria-label={`Change your rating of ${seasonName.toLowerCase()}`}
              >
                <span>Your rating</span>
                <Score value={seasonRating.mine} />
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
              <li
                key={episode.id}
                className="ep"
                style={hasStills ? undefined : { gridTemplateColumns: "34px minmax(0,1fr) auto" }}
              >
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
                      <span>Date TBA</span>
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
                        <button
                          type="button"
                          className="btn btn--soft btn--sm ep__rated"
                          aria-label={`Change your rating of episode ${episodeNumber}`}
                        >
                          <Score value={rating.mine} />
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
