import { cn } from "cn";
import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Average, Score } from "@/components/media/score";
import { WantButton } from "@/components/media/want-button";
import { Icon } from "@/components/ui/icon";
import { STATUS_ICONS, statusLabel } from "@/lib/library";
import type { Universe, UniverseTitle } from "@/lib/links";
import { mediaPath } from "@/lib/media";
import { basedOn, placeLine, placesOf, type Statuses, wayIn } from "@/lib/universe-layout";

type Props = {
  universe: Universe;
  /** The titles to show: all of them, or those of the chosen media. */
  shown: UniverseTitle[];
  status: Statuses;
  rating: Record<string, number>;
  average: Record<string, number | null>;
};

const anchor = (mediaId: string) => `stop-${mediaId}`;

/**
 * One universe as a journey from top to bottom, a year at a time. Each title says which series it
 * belongs to and where in it, and what it is based on links back up the page.
 */
export function UniverseList({ universe, shown, status, rating, average }: Props) {
  const places = placesOf(universe);
  const way = wayIn(universe.titles, status);
  const shownIds = new Set(shown.map((title) => title.mediaId));
  const years = [...new Set(shown.map((title) => title.releaseYear))];

  return (
    <div className="journey">
      {way && shownIds.has(way.id) && (
        <a className="btn btn--soft btn--sm journey__jump" href={`#${anchor(way.id)}`}>
          <Icon name="arrow-r" size="sm" /> Jump to {way.label.toLowerCase()}
        </a>
      )}
      <ol className="journey__years">
        {years.map((year) => (
          <li key={year ?? "tba"} className="jyear">
            <h3 className="jyear__label">{year ?? "No date yet"}</h3>
            <ul className="jyear__stops">
              {shown
                .filter((title) => title.releaseYear === year)
                .map((title) => {
                  const place = places.get(title.mediaId);
                  const line = place && placeLine(place);
                  const mark = status[title.mediaId];
                  const sources = basedOn(universe, title.mediaId);
                  return (
                    <li
                      key={title.mediaId}
                      id={anchor(title.mediaId)}
                      className={cn(
                        "stop",
                        mark === "finished" && "is-done",
                        way?.id === title.mediaId && "is-next",
                      )}
                    >
                      {way?.id === title.mediaId && <span className="stop__flag">{way.label}</span>}
                      <Thumb title={title} decorative />
                      <div className="stop__body">
                        {line && <span className="stop__series">{line}</span>}
                        <Link className="stop__name" href={mediaPath(title.type, title.providerId)}>
                          {place?.short ?? title.title}
                        </Link>
                        <div className="row__sub">
                          <Medium type={title.type} />
                          <Average value={average[title.mediaId]} />
                        </div>
                        {sources.length > 0 && (
                          <p className="stop__source">
                            <span>Based on</span>
                            {sources.map((source) => (
                              <a
                                key={source.mediaId}
                                href={
                                  shownIds.has(source.mediaId)
                                    ? `#${anchor(source.mediaId)}`
                                    : mediaPath(source.type, source.providerId)
                                }
                              >
                                <Medium type={source.type} label={false} />
                                <cite>{places.get(source.mediaId)?.short ?? source.title}</cite>
                                <span className="mono">{source.releaseYear ?? "TBA"}</span>
                              </a>
                            ))}
                          </p>
                        )}
                      </div>
                      <div className="stop__end">
                        <Score value={rating[title.mediaId]} />
                        {mark ? (
                          <span className="chip">
                            <Icon name={STATUS_ICONS[mark]} size="sm" />
                            {statusLabel(mark, title.type)}
                          </span>
                        ) : (
                          <WantButton
                            mediaId={title.mediaId}
                            type={title.type}
                            title={title.title}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
