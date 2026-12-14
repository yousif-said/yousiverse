import { cn } from "cn";
import Link from "next/link";
import type { CSSProperties } from "react";
import { shortDate } from "@/lib/days";
import { formatRating } from "@/lib/format";
import { RatingInDialog } from "./episode-rating";
import { hasAired } from "./episodes-season";

type Episode = { id: string; episodeNumber: number; name: string; airDate: string | null };
type Rating = { average: number | null; mine: number | null };

type Props = {
  showPath: string;
  seasons: { seasonNumber: number; episodes: Episode[] }[];
  ratings: Map<string, Rating>;
  today: string;
  stayAt?: string;
};

const DARKEST_AT = 7.2;
const BRIGHTEST_AT = 9.6;
const DARK_TEXT_ABOVE = 0.52;

type CellProps = {
  href: string;
  stayAt?: string;
  place: string;
  episode: Episode;
  rating: Rating | undefined;
  aired: boolean;
};

function Cell({ href, stayAt, place, episode, rating, aired }: CellProps) {
  const average = rating?.average == null ? null : rating.average / 4;
  const mine = rating?.mine ?? null;
  const strength =
    average === null
      ? 0
      : Math.min(1, Math.max(0, (average - DARKEST_AT) / (BRIGHTEST_AT - DARKEST_AT)));
  const says =
    average !== null
      ? `${episode.name}: everyone ${average.toFixed(1)}${mine === null ? "" : `, you ${formatRating(mine)}`}`
      : aired
        ? `${episode.name}: no ratings yet`
        : `${episode.name}, ${episode.airDate ? shortDate(episode.airDate) : "date to be announced"}`;

  const className = cn(
    "heat__cell",
    average === null && "none",
    strength > DARK_TEXT_ABOVE && "hi",
    mine !== null && "mine",
  );
  const style = { "--q": strength.toFixed(2) } as CSSProperties;
  const shown = average !== null ? average.toFixed(1) : aired ? "–" : "·";

  if (!aired) {
    return (
      <Link
        className={className}
        style={style}
        href={href}
        title={says}
        aria-label={`${place}, ${says}`}
        prefetch={false}
      >
        {shown}
      </Link>
    );
  }
  return (
    <RatingInDialog
      target={{ episodeId: episode.id }}
      name={episode.name}
      place={place}
      href={href}
      stayAt={stayAt}
    >
      <button
        type="button"
        className={className}
        style={style}
        title={says}
        aria-label={`${place}, ${says}. Rate it`}
      >
        {shown}
      </button>
    </RatingInDialog>
  );
}

export function Heatmap({ showPath, seasons, ratings, today, stayAt }: Props) {
  const columns = Math.max(...seasons.map((season) => season.episodes.length));

  return (
    <>
      <div className="heat" style={{ "--cols": columns } as CSSProperties}>
        <div className="heat__row heat__head" aria-hidden="true">
          <span />
          {Array.from({ length: columns }, (_, index) => index + 1).map((number) => (
            <span key={number} style={{ textAlign: "center" }}>
              {number}
            </span>
          ))}
        </div>
        {seasons.map(({ seasonNumber, episodes }) => (
          <div key={seasonNumber} className="heat__row">
            <span>{seasonNumber === 0 ? "SP" : `S${seasonNumber}`}</span>
            {episodes.map((episode) => (
              <Cell
                key={episode.id}
                href={`${showPath}/seasons/${seasonNumber}/episodes/${episode.episodeNumber}`}
                place={
                  seasonNumber === 0
                    ? `Special ${episode.episodeNumber}`
                    : `Season ${seasonNumber}, episode ${episode.episodeNumber}`
                }
                stayAt={stayAt}
                episode={episode}
                rating={ratings.get(episode.id)}
                aired={hasAired(episode, today)}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="heat__key">
        <span>Lower</span>
        <i aria-hidden="true" />
        <span>Higher</span>
        <span style={{ marginLeft: 14 }}>
          Global average per episode. White underlines indicate you've already rated the episode.
        </span>
      </div>
    </>
  );
}
