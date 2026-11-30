import { Shelf, TitleCard } from "@/components/media/title-card";
import { SectionHead } from "@/components/ui/section-head";
import { namesOf } from "@/lib/for-us";
import { formatRating } from "@/lib/format";
import { getQueryClient, trpc } from "@/trpc/server";

/**
 * One row of recommendations: what several of the person's favourites agree on, or else titles
 * like the one they rated highest. Rendered inside a `Suspense` boundary: the first time,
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
          title="Where your favourites agree"
          more={{ href: "/recommendations", label: "For you" }}
        />
        <Shelf>
          {picks.map((title) => (
            <TitleCard
              key={`${title.type}:${title.providerId}`}
              title={title}
              why={`Like ${namesOf(title.because.slice(0, 2))}`}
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
        title={`Because you rated ${row.seed.title} ${formatRating(row.seed.rating)}`}
        more={{ href: "/recommendations", label: "For you" }}
      />
      <Shelf>
        {row.titles.map((title) => (
          <TitleCard key={`${title.type}:${title.providerId}`} title={title} />
        ))}
      </Shelf>
    </section>
  );
}
