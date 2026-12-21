"use client";

import { useQuery } from "@tanstack/react-query";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { useTRPC } from "@/trpc/client";

export function MoreLikeThis({ mediaId }: { mediaId: string }) {
  const trpc = useTRPC();
  const alike = useQuery(trpc.recommendations.like.queryOptions({ mediaId }));
  const titles = alike.data?.titles ?? [];
  const failed = alike.isError || (alike.data?.incomplete && titles.length === 0);
  if (titles.length === 0 && !failed) return null;

  return (
    <section aria-labelledby="alike-h">
      <SectionHead title="More like this" id="alike-h" />
      {failed ? (
        <p role="status" className="note">
          <Icon name="info" size="sm" />
          <span>Similar titles could not be loaded right now. Try again in a little while.</span>
        </p>
      ) : (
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
                      status={title.status}
                    />
                  </span>
                </>
              }
            />
          ))}
        </Shelf>
      )}
    </section>
  );
}
