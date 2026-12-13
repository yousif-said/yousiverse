import { cn } from "cn";
import type { ComponentProps } from "react";
import { Ambient } from "@/components/ui/ambient";
import { Icon } from "@/components/ui/icon";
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

/** Shown in place of a year for a title that has no date at all. */
export const NO_DATE = "Date to be announced";

type Props = {
  title: TitleArt & {
    mediaId: string;
    overview: string | null;
    /** The day it came out or comes out, when the catalog knows the day. */
    releaseDate: string | null;
  };
  /** What follows the medium in the hero's first line. Anything empty is left out. */
  meta: (string | number | null | undefined | false)[];
  /** Who made it, for a book or a game: shown under the name as "by ...". */
  by?: React.ReactNode;
  tagline?: string | null;
  facts: Fact[];
  /** For a show: the season picked in the address, if any. */
  season?: number;
};

/**
 * The page of one movie, show, game, or book: the hero with the status control, then what
 * there is to do and read about it beside its details. A title that is not out yet has a
 * countdown in place of its average, and cannot be rated or reviewed.
 */
export function TitlePage({ title, meta, by, tagline, facts, season }: Props) {
  const { mediaId, type } = title;
  const target = { mediaId };
  const comingOn = title.releaseDate && title.releaseDate > usToday() ? title.releaseDate : null;

  // The hero and each part below fetch what they need side by side; the page still arrives
  // whole, as nothing here is wrapped in Suspense.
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
            <p className="prose whitespace-pre-line">{title.overview ?? "No description yet."}</p>
          </section>
          {(type === "movie" || type === "tv") && <CastAndCrew mediaId={mediaId} />}
          <MoreLikeThis mediaId={mediaId} />
        </div>
        <aside className="taside" aria-label="More about this title">
          <Facts type={type} facts={facts} />
          <Friends mediaId={mediaId} />
          <CollectPanel title={title} />
          {type === "book" && (
            <div className="note">
              <Icon name="info" />
              <span>Book prices are not covered yet.</span>
            </div>
          )}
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

/** The ratings of people the viewer follows: the same answer the hero asked for. */
async function Friends({ mediaId }: { mediaId: string }) {
  const followed = await getQueryClient().fetchQuery(
    trpc.ratings.fromFollowing.queryOptions({ target: { mediaId } }),
  );
  return <FriendsPanel ratings={followed} />;
}
