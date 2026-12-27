"use client";

import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { CrossCard } from "@/components/media/cross-card";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { ShowMore } from "@/components/ui/show-more";
import { useTRPC } from "@/trpc/client";

const SHOWN_AT_FIRST = 8;

/** A shelf of the first few, which opens into all of them. */
function Opening({ cards }: { cards: ReactNode[] }) {
  const [open, setOpen] = useState(false);
  if (open || cards.length <= SHOWN_AT_FIRST) {
    return open ? <Wall>{cards}</Wall> : <Shelf>{cards}</Shelf>;
  }
  return (
    <>
      <Shelf>{cards.slice(0, SHOWN_AT_FIRST)}</Shelf>
      <ShowMore onClick={() => setOpen(true)} />
    </>
  );
}

export function MoreLikeThis({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const alike = useQuery(trpc.recommendations.like.queryOptions({ mediaId }));
  const titles = alike.data?.titles ?? [];
  // The title's Youniverse is drawn in full right above this.
  const cross = alike.data?.cross.filter((pick) => pick.matchKind !== "universe") ?? [];
  const failed = alike.isError || (alike.data?.incomplete && titles.length === 0);
  if (alike.isPending) {
    return (
      <section role="status" aria-label="Finding similar titles">
        <HeadBones />
        <ShelfBones count={6} />
      </section>
    );
  }
  if (titles.length === 0 && cross.length === 0 && !failed) {
    return (
      <div className="empty">
        <p>No similar titles yet</p>
      </div>
    );
  }

  return (
    <>
      {(titles.length > 0 || failed) && (
        <section aria-labelledby="alike-h">
          <SectionHead title="More like this" id="alike-h" />
          {failed ? (
            <p role="status" className="note">
              <Icon name="info" size="sm" />
              <span>Similar titles couldn't load. Try again.</span>
            </p>
          ) : (
            <Opening
              cards={titles.map((title) => (
                <TitleCard
                  key={`${title.type}:${title.providerId}`}
                  title={title}
                  status={title.status}
                  meta={
                    <>
                      <YearMeta title={title} />
                      <span className="card__acts">
                        <StatusMenu
                          type={title.type}
                          providerId={title.providerId}
                          title={title.title}
                          releaseDate={title.releaseDate}
                          releaseYear={title.releaseYear}
                          status={title.status}
                        />
                      </span>
                    </>
                  }
                />
              ))}
            />
          )}
        </section>
      )}
      {cross.length > 0 && (
        <section aria-labelledby="cross-h">
          <SectionHead title="Across media" id="cross-h" />
          <Opening
            cards={cross.map((pick) => (
              <CrossCard key={`${pick.type}:${pick.providerId}`} pick={pick} status={pick.status} />
            ))}
          />
        </section>
      )}
    </>
  );
}
