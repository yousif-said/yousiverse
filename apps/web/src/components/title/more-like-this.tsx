"use client";

import { useQuery } from "@tanstack/react-query";
import { CrossPickTile } from "@/components/media/cross-card";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { useTRPC } from "@/trpc/client";

export function MoreLikeThis({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const alike = useQuery(trpc.recommendations.like.queryOptions({ mediaId }));
  const titles = alike.data?.titles ?? [];
  const cross = alike.data?.cross ?? [];
  const failed =
    alike.isError || (alike.data?.incomplete && titles.length === 0 && cross.length === 0);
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
    <section aria-labelledby="alike-h">
      <SectionHead title="More like this" id="alike-h" />
      {failed ? (
        <p role="status" className="note">
          <Icon name="info" size="sm" />
          <span>Similar titles couldn't load. Try again.</span>
        </p>
      ) : (
        <>
          {titles.length > 0 && (
            <Shelf>
              {titles.map((title) => (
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
                          status={title.status}
                        />
                      </span>
                    </>
                  }
                />
              ))}
            </Shelf>
          )}
          {cross.length > 0 && (
            <div className="alike-cross">
              <h3 className="label alike-cross__head">Across media</h3>
              <div className="shelf-wrap">
                <div className="alike-cross__shelf">
                  {cross.map((pick) => (
                    <CrossPickTile key={`${pick.type}:${pick.providerId}`} pick={pick} />
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
