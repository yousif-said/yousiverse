import Link from "next/link";
import { Score } from "@/components/media/score";
import { SectionHead } from "@/components/ui/section-head";
import { usToday } from "@/lib/days";
import { formatAverage, pluralize } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { getQueryClient, trpc } from "@/trpc/server";
import { RatingInDialog } from "./episode-rating";
import { inRankOrder, seasonLabel, seasonsOut } from "./episodes-season";
import { RankSeasonsButton } from "./rank-seasons";
import { SeasonRows } from "./season-rows";

type Props = { show: { mediaId: string; providerId: string; title: string } };

/** Every season out so far on the show's first page: rate one, or put them in order. */
export async function Seasons({ show }: Props) {
  const queryClient = getQueryClient();
  const { mediaId } = show;
  const [stored, ratings, ranking] = await Promise.all([
    queryClient.fetchQuery(trpc.media.episodes.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.ratings.forSeasons.queryOptions({ mediaId })),
    queryClient.fetchQuery(trpc.ratings.seasonRanking.queryOptions({ mediaId })),
  ]);
  const seasons = seasonsOut(stored, usToday());
  if (seasons.length < 2) return null;

  const ratingOf = new Map(ratings.map((rating) => [rating.seasonId, rating]));
  const path = mediaPath("tv", show.providerId);

  return (
    <section aria-labelledby="seasons-h">
      <SectionHead
        title={ranking.length > 0 ? "Your season ranking" : "Seasons"}
        id="seasons-h"
        sub={ranking.length > 0 ? "Favorite first" : "Rate each one, or rank them all"}
        action={
          <RankSeasonsButton
            show={show}
            ranking={ranking}
            seasons={seasons.map(({ id, seasonNumber }) => ({
              id,
              name: seasonLabel(seasonNumber),
              rating: ratingOf.get(id)?.mine ?? null,
            }))}
          />
        }
      />
      <SeasonRows>
        {inRankOrder(seasons, ranking).map(({ season, place }) => {
          const name = seasonLabel(season.seasonNumber);
          const rating = ratingOf.get(season.id);
          return (
            <li key={season.id} className="season-row">
              {place !== null && (
                <span className="season-row__n">
                  <span className="sr-only">Number </span>
                  {place}
                </span>
              )}
              <div className="min-w-0">
                <Link
                  className="row__title block"
                  href={`${path}?season=${season.seasonNumber}`}
                  prefetch={false}
                >
                  {name}
                </Link>
                <span className="season-row__sub">
                  {pluralize(season.episodes.length, "episode")}
                  {rating?.average != null && ` · average ${formatAverage(rating.average)}`}
                </span>
              </div>
              <RatingInDialog target={{ seasonId: season.id }} name={name} place={show.title}>
                {rating?.mine != null ? (
                  <button type="button" className="btn btn--soft btn--sm">
                    <Score value={rating.mine} />
                    <span className="sr-only">, change your rating of {name.toLowerCase()}</span>
                  </button>
                ) : (
                  <button type="button" className="btn btn--soft btn--sm">
                    Rate<span className="sr-only"> {name.toLowerCase()}</span>
                  </button>
                )}
              </RatingInDialog>
            </li>
          );
        })}
      </SeasonRows>
    </section>
  );
}
