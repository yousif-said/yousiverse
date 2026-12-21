import Link from "next/link";
import type { CSSProperties } from "react";
import { HideSuggestion } from "@/components/suggest/hide-suggestion";
import { Icon } from "@/components/ui/icon";
import type { LibraryStatus } from "@/lib/library";
import { type MediaType, mediaPath } from "@/lib/media";
import { ratioOf, type TitleArt } from "@/lib/titles";
import { Artwork } from "./artwork";
import { Medium } from "./medium";
import { StatusMenu } from "./status-menu";
import { YearMeta } from "./title-card";

export type CrossPickData = TitleArt & {
  releaseDate: string | null;
  releaseYear: number | null;
  backdropUrl: string | null;
  because: string;
  becauseType: MediaType;
  source: TitleArt;
  creatorName: string | null;
  matchKind: "universe" | "creator" | "taste";
  sharedGenres: string[];
};

function Bridge({ from, to }: { from: MediaType; to: MediaType }) {
  return (
    <span className="cross-bridge" aria-hidden="true">
      <Medium type={from} label={false} />
      <span className="cross-bridge__arrow">→</span>
      <Medium type={to} label={false} />
    </span>
  );
}

export function CrossCard({
  pick,
  status,
  hide = false,
}: {
  pick: CrossPickData;
  status?: LibraryStatus | null;
  hide?: boolean;
}) {
  const seedHref = mediaPath(pick.source.type, pick.source.providerId);
  const seedLink = (
    <Link className="cross-pick__seed" href={seedHref} prefetch={false}>
      {pick.source.title}
    </Link>
  );

  return (
    <article className="cross-pick">
      <div className="cross-pick__pair">
        <div
          className="cross-pick__from"
          style={{ "--ratio": ratioOf(pick.source) } as CSSProperties}
        >
          <Artwork title={pick.source} size="small" decorative />
        </div>
        <span className="cross-pick__arrow" aria-hidden="true">
          <Icon name="arrow-r" size="sm" />
        </span>
        <div className="cross-pick__to" style={{ "--ratio": ratioOf(pick) } as CSSProperties}>
          <Artwork title={pick} size="medium" status={status} decorative />
        </div>
      </div>
      <div className="cross-pick__body">
        <Link
          className="cross-pick__title"
          href={mediaPath(pick.type, pick.providerId)}
          prefetch={false}
        >
          {pick.title}
        </Link>
        <div className="cross-pick__meta">
          <YearMeta title={pick} />
          <span className="card__acts">
            <StatusMenu
              type={pick.type}
              providerId={pick.providerId}
              title={pick.title}
              releaseDate={pick.releaseDate}
              status={status}
            />
            {hide && <HideSuggestion title={pick} />}
          </span>
        </div>
        <div className="cross-pick__why">
          <Bridge from={pick.source.type} to={pick.type} />
          <span className="cross-pick__reason">
            {pick.matchKind === "universe" ? (
              <>Same youniverse as {seedLink}</>
            ) : pick.matchKind === "creator" ? (
              <>Same creator as {seedLink}</>
            ) : (
              <>
                Like {seedLink}
                {pick.sharedGenres.length > 0 && ` · ${pick.sharedGenres.join(", ")}`}
              </>
            )}
          </span>
        </div>
      </div>
    </article>
  );
}

export function CrossPickTile({
  pick,
}: {
  pick: CrossPickData & { status: LibraryStatus | null };
}) {
  const reason =
    pick.matchKind === "universe"
      ? "Same youniverse"
      : pick.matchKind === "creator"
        ? pick.creatorName
          ? `By ${pick.creatorName}`
          : "Same creator"
        : pick.sharedGenres.join(", ") || "Similar vibe";

  return (
    <article className="cross-tile" style={{ "--ratio": ratioOf(pick) } as CSSProperties}>
      <div className="card__art">
        <Artwork title={pick} status={pick.status} decorative />
      </div>
      <div className="cross-pick__body">
        <Link
          className="cross-pick__title"
          href={mediaPath(pick.type, pick.providerId)}
          prefetch={false}
        >
          {pick.title}
        </Link>
        <div className="cross-pick__meta">
          <YearMeta title={pick} />
          <span className="card__acts">
            <StatusMenu
              type={pick.type}
              providerId={pick.providerId}
              title={pick.title}
              releaseDate={pick.releaseDate}
              status={pick.status}
            />
          </span>
        </div>
        <div className="cross-pick__why">
          <Bridge from={pick.becauseType} to={pick.type} />
          <span className="cross-pick__reason">{reason}</span>
        </div>
      </div>
    </article>
  );
}
