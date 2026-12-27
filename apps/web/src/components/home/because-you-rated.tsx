import { Score } from "@/components/media/score";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { TitleNames } from "@/components/media/title-names";
import { HideSuggestion } from "@/components/suggest/hide-suggestion";
import { SectionHead } from "@/components/ui/section-head";
import { getQueryClient, trpc } from "@/trpc/server";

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
                  <span className="card__acts">
                    <StatusMenu
                      type={title.type}
                      providerId={title.providerId}
                      title={title.title}
                      releaseDate={title.releaseDate}
                      releaseYear={title.releaseYear}
                    />
                    <HideSuggestion title={title} />
                  </span>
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
            Because you rated <cite>{row.seed.title}</cite>
          </>
        }
        action={<Score value={row.seed.rating} />}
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
                <span className="card__acts">
                  <StatusMenu
                    type={title.type}
                    providerId={title.providerId}
                    title={title.title}
                    releaseDate={title.releaseDate}
                    releaseYear={title.releaseYear}
                  />
                  <HideSuggestion title={title} />
                </span>
              </>
            }
          />
        ))}
      </Shelf>
    </section>
  );
}
