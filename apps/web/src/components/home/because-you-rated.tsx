import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { TitleNames } from "@/components/media/title-names";
import { HideSuggestion } from "@/components/suggest/hide-suggestion";
import { SectionHead } from "@/components/ui/section-head";
import { formatRating } from "@/lib/format";
import { getQueryClient, trpc } from "@/trpc/server";

/**
 * One row of recommendations: the best suggestions of every medium, or else titles
 * like the one favorite they have. Rendered inside a `Suspense` boundary: the first time,
 * similar titles are fetched from a provider, and the rest of Home should not wait for that.
 */
export async function BecauseYouRated() {
  const { picks, rows } = await getQueryClient().fetchQuery(
    trpc.recommendations.forYou.queryOptions(),
  );
  if (picks.length > 0) {
    return (
      <section className="section" aria-labelledby="rec-h">
        <SectionHead
          id="rec-h"
          title="Top picks for you"
          more={{ href: "/recommendations", label: "For you" }}
        />
        <Shelf>
          {picks.map((title) => (
            <TitleCard
              key={`${title.type}:${title.providerId}`}
              title={title}
              meta={
                <>
                  <YearMeta title={title} />
                  <HideSuggestion title={title} />
                </>
              }
              why={
                <>
                  Like <TitleNames names={title.because.slice(0, 2)} />
                </>
              }
            />
          ))}
        </Shelf>
      </section>
    );
  }
  const [row] = rows;
  if (!row) return null;

  return (
    <section className="section" aria-labelledby="rec-h">
      <SectionHead
        id="rec-h"
        title={
          <>
            Because you rated <cite>{row.seed.title}</cite> {formatRating(row.seed.rating)}
          </>
        }
        more={{ href: "/recommendations", label: "For you" }}
      />
      <Shelf>
        {row.titles.map((title) => (
          <TitleCard
            key={`${title.type}:${title.providerId}`}
            title={title}
            meta={
              <>
                <YearMeta title={title} />
                <HideSuggestion title={title} />
              </>
            }
          />
        ))}
      </Shelf>
    </section>
  );
}
