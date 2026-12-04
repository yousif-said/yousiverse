"use client";

import { cn } from "cn";
import Link from "next/link";
import { type CSSProperties, Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Artwork } from "@/components/media/artwork";
import { Icon } from "@/components/ui/icon";
import { statusLabel } from "@/lib/library";
import type { Universe, UniverseTitle } from "@/lib/links";
import { MEDIA, mediaPath } from "@/lib/media";
import {
  LANES,
  mapColumns,
  neighborsOf,
  placesOf,
  type Statuses,
  wayIn,
  yearSpan,
} from "@/lib/universe-layout";
import { MapLines } from "./map-lines";

type Props = { universe: Universe; status: Statuses };

/**
 * One universe as a map: a lane for each medium, a column for each year or few years, and a line
 * for each verified link. Lines stay quiet until a title is pointed at or focused; then its own
 * light up and everything else fades. Without the lines it is still a grid of links.
 */
export function UniverseMap({ universe, status }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [fade, setFade] = useState({ left: false, right: false });

  const columns = useMemo(() => mapColumns(universe.titles), [universe.titles]);
  const places = useMemo(() => placesOf(universe), [universe]);
  const lanes = LANES.filter((lane) => universe.titles.some((title) => title.type === lane));
  const way = wayIn(universe.titles, status);
  const wayId = way?.id;
  const linked = neighborsOf(universe, active);
  const kinds = new Set(universe.links.map((link) => link.kind));

  // A universe wider than the page opens with the way in on screen, and fades at a cut-off edge.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const flag = wayId && box.querySelector(`[data-node="${wayId}"]`);
    if (flag) {
      const offset = flag.getBoundingClientRect().left - box.getBoundingClientRect().left;
      if (offset > box.clientWidth * 0.6) box.scrollLeft = offset - 180;
    }
    const report = () => {
      const left = box.scrollLeft > 8;
      const right = box.scrollLeft + box.clientWidth < box.scrollWidth - 8;
      setFade((now) => (now.left === left && now.right === right ? now : { left, right }));
    };
    report();
    box.addEventListener("scroll", report, { passive: true });
    window.addEventListener("resize", report);
    return () => {
      box.removeEventListener("scroll", report);
      window.removeEventListener("resize", report);
    };
  }, [wayId]);

  const leave = (id: string) => setActive((current) => (current === id ? null : current));

  const node = (title: UniverseTitle) => {
    const mark = status[title.mediaId];
    const place = places.get(title.mediaId);
    const numbered = place && place.series.titles.length > 1;
    const name = [title.title, MEDIA[title.type].one, title.releaseYear ?? "no date yet"];
    if (mark) name.push(statusLabel(mark, title.type));
    return (
      <Link
        key={title.mediaId}
        className={cn(
          "map__node",
          active === title.mediaId && "is-active",
          linked.has(title.mediaId) && "is-linked",
        )}
        href={mediaPath(title.type, title.providerId)}
        data-node={title.mediaId}
        aria-label={name.join(", ")}
        onMouseEnter={() => setActive(title.mediaId)}
        onMouseLeave={() => leave(title.mediaId)}
        onFocus={() => setActive(title.mediaId)}
        onBlur={() => leave(title.mediaId)}
      >
        {way?.id === title.mediaId && <span className="map__flag">{way.label}</span>}
        <span className="map__pic">
          <Artwork title={title} size="small" link={false} />
          {/* Its place in its series, filled as far as the person has got with it. */}
          <span className={cn("map__n", mark && `is-${mark}`)} aria-hidden="true">
            {numbered ? place.index + 1 : ""}
          </span>
        </span>
        <span className="map__name">{place?.short ?? title.title}</span>
      </Link>
    );
  };

  return (
    <>
      <div
        ref={scroller}
        className={cn(
          "map",
          active && "is-focusing",
          fade.left && "fade-l",
          fade.right && "fade-r",
        )}
      >
        <div className="map__grid" style={{ "--cols": columns.length } as CSSProperties}>
          <span className="map__corner" />
          {columns.map((column) => (
            <span key={`${column.from}`} className="map__year">
              {yearSpan(column.from, column.to)}
            </span>
          ))}
          {lanes.map((lane) => (
            <Fragment key={lane}>
              <span className={`map__lane c-${lane}`}>
                <Icon name={MEDIA[lane].icon} size="sm" />
                <span>{MEDIA[lane].label}</span>
              </span>
              {columns.map((column) => (
                <div key={`${column.from}`} className="map__cell">
                  {column.cells[lane]?.map(node)}
                </div>
              ))}
            </Fragment>
          ))}
          <MapLines links={universe.links} active={active} />
        </div>
      </div>
      <div className="legend">
        <span>
          <i aria-hidden="true" />
          Followed by
        </span>
        <span>
          <i className="adapt" aria-hidden="true" />
          Based on
        </span>
        {kinds.has("same_franchise") && (
          <span>
            <i className="same" aria-hidden="true" />
            Same Youniverse
          </span>
        )}
        <span>
          <i className="dot is-finished" aria-hidden="true" />
          Finished
        </span>
        <span>
          <i className="dot is-in_progress" aria-hidden="true" />
          In progress
        </span>
        <span>
          <i className="dot is-want" aria-hidden="true" />
          Want
        </span>
      </div>
    </>
  );
}
