import type { RouterOutputs } from "@yousiverse/api";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { formatAverage, pluralize } from "@/lib/format";
import { MEDIA } from "@/lib/media";
import { histogramLabel, LIBRARY_ID, profilePath } from "@/lib/profile";

type Props = {
  stats: RouterOutputs["profiles"]["stats"];
  rater: string;
  username: string;
  asOthers?: boolean;
};

export function TasteStrip({ stats, rater, username, asOthers }: Props) {
  const { count, average, histogram } = stats.ratings;
  const peak = Math.max(...histogram, 1);
  const bars = histogram.map((ratings, halfPoints) => ({ at: halfPoints / 2, ratings }));

  return (
    <div className="taste">
      {stats.media.map((medium) => (
        <Link
          key={medium.type}
          href={`${profilePath(username, { type: medium.type, asOthers })}#${LIBRARY_ID}`}
        >
          <span className={`med med--${medium.type}`}>
            <Icon name={MEDIA[medium.type].icon} size="sm" />
            {MEDIA[medium.type].label}
          </span>
          <b>{medium.titles.toLocaleString("en-US")}</b>
          <small>average {formatAverage(medium.average)}</small>
        </Link>
      ))}
      <div>
        <span className="label">How {rater}</span>
        <div className="histo" role="img" aria-label={histogramLabel(histogram)}>
          {bars.map((bar) => (
            <i key={bar.at} style={{ height: `${Math.max(4, (bar.ratings / peak) * 100)}%` }} />
          ))}
        </div>
        <div className="histo__ax" aria-hidden="true">
          <span>0</span>
          <span>5</span>
          <span>10</span>
        </div>
        <small>
          {pluralize(count, "rating")}, average {formatAverage(average)}
        </small>
      </div>
    </div>
  );
}
