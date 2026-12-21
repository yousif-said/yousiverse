import { StatusMenu } from "@/components/media/status-menu";
import { TitleCard, YearMeta } from "@/components/media/title-card";
import { SectionHead } from "@/components/ui/section-head";
import { isUnreleased } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { relationTo, universePath, universeProgress, universeTitle } from "@/lib/links";
import { getMarks } from "@/lib/marks";
import { getUniverseOfTitle } from "@/lib/universes";

export async function UniverseStrip({ mediaId }: { mediaId: string }) {
  const universe = await getUniverseOfTitle(mediaId);
  if (!universe) return null;

  const { titles, links } = universe;
  const { status, rating } = await getMarks(titles.map((title) => title.mediaId));
  const mediums = new Set(titles.map((title) => title.type)).size;
  const summary = `${pluralize(titles.length, "title")} across ${pluralize(mediums, "medium", "mediums")}.`;

  return (
    <section aria-labelledby="universe-h">
      <SectionHead
        id="universe-h"
        title={universeTitle(universe.name)}
        sub={`${summary} You've finished ${universeProgress(titles, status).finished}.`}
        more={{ label: "See the map", href: universePath(universe.id) }}
      />
      {/* biome-ignore lint/a11y/useSemanticElements: the design system styles this strip as nested blocks, and it is a list to read. */}
      <div className="uni toned" role="list">
        {titles.map((title) => {
          const here = title.mediaId === mediaId;
          return (
            // biome-ignore lint/a11y/useSemanticElements: an item of the list above.
            <div
              key={title.mediaId}
              className={here ? "uni__node here" : "uni__node"}
              role="listitem"
            >
              <span className="label uni__rel">
                {here ? "You are here" : relationTo(links, mediaId, title.mediaId)}
              </span>
              <span className="uni__rail" />
              <TitleCard
                title={title}
                status={status.get(title.mediaId)}
                meta={
                  <>
                    <YearMeta title={title} />
                    <span className="card__acts">
                      <StatusMenu
                        mediaId={title.mediaId}
                        type={title.type}
                        title={title.title}
                        status={status.get(title.mediaId)}
                        rating={rating.get(title.mediaId) ?? null}
                        unreleased={isUnreleased(title.releaseDate)}
                      />
                    </span>
                  </>
                }
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
