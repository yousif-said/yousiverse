import { imageAt } from "@yousiverse/integrations/images";
import Link from "next/link";
import { Average, Score } from "@/components/media/score";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import { untilLabel, usToday } from "@/lib/days";
import { formatDate, formatRuntime, pluralize } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";
import { RatingInDialog } from "./episode-rating";
import { hasAired, openingSeason, seasonsToShow } from "./episodes-season";
import { Heatmap } from "./heatmap";

type Props = {
  show: { mediaId: string; providerId: string; title: string };
  season?: number;
  linkTo?: "show" | "season";
};

const MOST_SEASONS_IN_HEATMAP = 12;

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
  const charted = seasons.filter(({ episodes }) => episodes.length > 0);
  const counted = charted.filter(({ seasonNumber }) => seasonNumber > 0);
  const episodeCount = counted.reduce((count, { episodes }) => count + episodes.length, 0);
  const hasStills = selected.episodes.some((episode) => episode.stillUrl);
  const seasonOut = selected.episodes.some((episode) => hasAired(episode, today));
  const seasonName = seasonLabel(selected.seasonNumber);
  const seasonRating = seasonOut
    ? await queryClient.fetchQuery(
        trpc.ratings.summary.queryOptions({ target: { seasonId: selected.id } }),
      )
    : null;
  const stayAt = linkTo === "show" ? seasonPath(selected.seasonNumber) : undefined;

  return (
    <section aria-labelledby="episodes-h">
      <SectionHead
        title="Episodes"
        id="episodes-h"
        sub={`${pluralize(counted.length, "season")}, ${pluralize(episodeCount, "episode")}`}
      />

      {charted.length > 0 && charted.length <= MOST_SEASONS_IN_HEATMAP && (
        <Heatmap
          showPath={showPath}
          seasons={charted}
          ratings={ratingOf}
          today={today}
          stayAt={stayAt}
        />
      )}

      <div className="toolbar" style={{ margin: "28px 0 6px" }}>
        <LinkSegmented
          label="Season"
          small
          choices={seasons.map(({ seasonNumber }) => ({
            href: seasonPath(seasonNumber),
            label: seasonLabel(seasonNumber),
            current: seasonNumber === selected.seasonNumber,
          }))}
        />
        {seasonRating && (
          <div className="season-rating">
            {seasonRating.mine != null && <span className="hint">Your rating</span>}
            <RatingInDialog
              target={{ seasonId: selected.id }}
              name={seasonName}
              place={show.title}
              stayAt={stayAt}
            >
              {seasonRating.mine != null ? (
                <button
                  type="button"
                  className="ep__rated"
                  aria-label={`Change your rating of ${seasonName.toLowerCase()}`}
                >
                  <Score value={seasonRating.mine} large />
                </button>
              ) : (
                <button type="button" className="btn btn--sm btn--soft">
                  Rate {seasonName.toLowerCase()}
                </button>
              )}
            </RatingInDialog>
          </div>
        )}
      </div>

      {selected.episodes.length === 0 ? (
        <div className="empty">
          <p>No episodes have been announced yet.</p>
        </div>
      ) : (
        <ol className="eps">
          {selected.episodes.map((episode) => {
            const { episodeNumber } = episode;
            const href = `${showPath}/seasons/${selected.seasonNumber}/episodes/${episodeNumber}`;
            const rating = ratingOf.get(episode.id);
            const out = hasAired(episode, today);
            return (
              <li
                key={episode.id}
                className="ep"
                style={hasStills ? undefined : { gridTemplateColumns: "30px minmax(0,1fr) auto" }}
              >
                <span className="ep__n" aria-hidden="true">
                  {episodeNumber}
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
                      // biome-ignore lint/performance/noImgElement: the provider's CDN already serves sized images, so Next's optimizer would only add cost.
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
                  <div className="ep__sub">
                    {episode.airDate ? (
                      <span className="mono">{formatDate(episode.airDate)}</span>
                    ) : (
                      <span>Date to be announced</span>
                    )}
                    {episode.runtimeMinutes !== null && episode.runtimeMinutes > 0 && (
                      <span className="mono">{formatRuntime(episode.runtimeMinutes)}</span>
                    )}
                    {out && <Average value={rating?.average} />}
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
                          className="ep__rated"
                          aria-label={`Change your rating of episode ${episodeNumber}`}
                        >
                          <Score value={rating.mine} large />
                        </button>
                      ) : (
                        <button type="button" className="btn btn--sm btn--ghost">
                          Rate<span className="sr-only"> episode {episodeNumber}</span>
                        </button>
                      )}
                    </RatingInDialog>
                  ) : (
                    <span className="chip chip--line">
                      {episode.airDate ? untilLabel(episode.airDate, today) : "To be announced"}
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
