import type { RouterOutputs } from "@yousiverse/api";
import { crossReason } from "@yousiverse/api/words";
import Link from "next/link";
import { HideSuggestion } from "@/components/suggest/hide-suggestion";
import { formatRating } from "@/lib/format";
import type { LibraryStatus } from "@/lib/library";
import { mediaPath } from "@/lib/media";
import { Thumb } from "./artwork";
import { StatusMenu } from "./status-menu";
import { TitleCard, YearMeta } from "./title-card";

type Props = {
  pick: RouterOutputs["recommendations"]["forYou"]["linked"][number];
  status?: LibraryStatus | null;
  /** Whether to name the title it comes from: not on that title's own page. */
  from?: boolean;
};

/** A title of another medium: a card like any other, then why it is here and what it comes from. */
export function CrossCard({ pick, status, from = false }: Props) {
  const { source } = pick;
  return (
    <TitleCard
      title={pick}
      status={status}
      meta={
        <>
          <YearMeta title={pick} />
          <span className="card__acts">
            <StatusMenu
              type={pick.type}
              providerId={pick.providerId}
              title={pick.title}
              releaseDate={pick.releaseDate}
              releaseYear={pick.releaseYear}
              status={status}
            />
            {from && <HideSuggestion title={pick} />}
          </span>
        </>
      }
      why={
        <>
          {crossReason(pick)}
          {from && (
            <Link
              className="cross-from"
              href={mediaPath(source.type, source.providerId)}
              prefetch={false}
            >
              <Thumb title={source} link={false} decorative />
              <span className="min-w-0">
                <span className="cross-from__label">
                  You rated {source.rating !== undefined && formatRating(source.rating)}
                </span>
                <span className="cross-from__title">{source.title}</span>
              </span>
            </Link>
          )}
        </>
      }
    />
  );
}
