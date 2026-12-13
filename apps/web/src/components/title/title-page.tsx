import { cn } from "cn";
import type { ComponentProps } from "react";
import { Ambient } from "@/components/ui/ambient";
import { SectionHead } from "@/components/ui/section-head";
import { UniverseStrip } from "@/components/universe/universe-strip";
import { usToday } from "@/lib/days";
import { statusLabel } from "@/lib/library";
import { ambientOf, type TitleArt, tonedClass, toneStyle } from "@/lib/titles";
import { getUniverseOf } from "@/lib/universes";
import { getQueryClient, trpc } from "@/trpc/server";
import { CastAndCrew } from "./cast-and-crew";
import { CollectPanel } from "./collect-panel";
import { Episodes } from "./episodes";
import { type Fact, Facts } from "./facts";
import { FriendsPanel } from "./friends-panel";
import { Hero } from "./hero";
import { MoreLikeThis } from "./more-like-this";
import { RatingDial } from "./rating-dial";
import { RatingDraft } from "./rating-draft";
import { Reviews } from "./reviews";
import { WhereToBuy } from "./where-to-buy";
import { WhereToWatch } from "./where-to-watch";

export const NO_DATE = "TBA";

type Props = {
  title: TitleArt & {
    mediaId: string;
    overview: string | null;

    releaseDate: string | null;
  };

  meta: (string | number | null | undefined | false)[];

  by?: React.ReactNode;
  tagline?: string | null;
  facts: Fact[];

  season?: number;
};

export function TitlePage({ title, meta, by, tagline, facts, season }: Props) {
  const { mediaId, type } = title;
  const target = { mediaId };
  const comingOn = title.releaseDate && title.releaseDate > usToday() ? title.releaseDate : null;

  return (
    <>
      <Ambient src={ambientOf(title)} />
      <TitleHero
        title={title}
        meta={meta.flatMap((item) => (item ? String(item) : []))}
        by={by || null}
        tagline={tagline || null}
        comingOn={comingOn}
      />
      <div className={cn("tgrid", tonedClass(title))} style={toneStyle(title)}>
        <div className="tmain">
          {!comingOn && (
            <RatingDraft>
              <div className="verdict">
                <RatingDial
                  target={target}
                  alsoDone={`Marked as ${statusLabel("finished", type).toLowerCase()}`}
                />
                <Reviews target={target} />
              </div>
            </RatingDraft>
          )}
          {(type === "movie" || type === "tv") && (
            <section aria-labelledby="watch-h">
              <SectionHead title="Where to watch" id="watch-h" />
              <WhereToWatch
                title={{ mediaId, type, title: title.title, releaseDate: title.releaseDate }}
              />
            </section>
          )}
          {type === "game" && (
            <section aria-labelledby="buy-h">
              <SectionHead title="Where to buy" id="buy-h" />
              <WhereToBuy title={{ mediaId, title: title.title, releaseDate: title.releaseDate }} />
            </section>
          )}
          {type === "tv" && (
            <Episodes
              show={{ mediaId, providerId: title.providerId, title: title.title }}
              season={season}
            />
          )}
          <UniverseStrip mediaId={mediaId} />
          <section aria-labelledby="about-h">
            <SectionHead title="About" id="about-h" />
            <p className="prose whitespace-pre-line">{title.overview ?? "No description yet"}</p>
          </section>
          {(type === "movie" || type === "tv") && <CastAndCrew mediaId={mediaId} />}
          <MoreLikeThis mediaId={mediaId} />
        </div>
        <aside className="taside" aria-label="More about this title">
          <Facts type={type} facts={facts} />
          <Friends mediaId={mediaId} />
          <CollectPanel title={title} />
        </aside>
      </div>
    </>
  );
}

type HeroProps = Pick<Props, "title"> &
  Pick<ComponentProps<typeof Hero>, "meta" | "by" | "tagline" | "comingOn">;

async function TitleHero({ title, ...shown }: HeroProps) {
  const { mediaId } = title;
  const target = { mediaId };
  const queryClient = getQueryClient();
  const [summary, followed, universe, entry] = await Promise.all([
    queryClient.fetchQuery(trpc.ratings.summary.queryOptions({ target })),
    queryClient.fetchQuery(trpc.ratings.fromFollowing.queryOptions({ target })),
    getUniverseOf(mediaId),
    queryClient.fetchQuery(trpc.library.entry.queryOptions({ mediaId })),
  ]);
  return (
    <Hero
      title={title}
      {...shown}
      average={summary.average}
      ratingCount={summary.count}
      followed={followed}
      universe={universe}
      entry={entry}
      rated={summary.mine !== null}
    />
  );
}

async function Friends({ mediaId }: { mediaId: string }) {
  const followed = await getQueryClient().fetchQuery(
    trpc.ratings.fromFollowing.queryOptions({ target: { mediaId } }),
  );
  return <FriendsPanel ratings={followed} />;
}
