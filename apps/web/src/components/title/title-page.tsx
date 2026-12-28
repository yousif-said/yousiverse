import { cn } from "cn";
import type { ComponentProps } from "react";
import { Ambient } from "@/components/ui/ambient";
import { LinkTabs } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import { UniverseStrip } from "@/components/universe/universe-strip";
import { isAwaited, isUnreleased } from "@/lib/days";
import { statusLabel } from "@/lib/library";
import { mediaPath } from "@/lib/media";
import { ambientOf, type TitleArt, tonedClass, toneStyle } from "@/lib/titles";
import { getUniverseOf } from "@/lib/universes";
import { getQueryClient, trpc } from "@/trpc/server";
import { CastAndCrew } from "./cast-and-crew";
import { CollectPanel } from "./collect-panel";
import { Episodes } from "./episodes";
import { type Fact, Facts } from "./facts";
import { Hero } from "./hero";
import { MoreLikeThis } from "./more-like-this";
import { RatingDial } from "./rating-dial";
import { RatingDraft } from "./rating-draft";
import { RatingsPanel } from "./ratings-panel";
import { Reviews } from "./reviews";
import { Seasons } from "./seasons";
import { WhereToBuy } from "./where-to-buy";
import { WhereToWatch } from "./where-to-watch";

export const NO_DATE = "TBA";

const TABS = [
  { tab: "overview", label: "Overview", icon: "info" },
  { tab: "episodes", label: "Episodes", icon: "list" },
  { tab: "related", label: "Related", icon: "orbit" },
] as const;
type Tab = (typeof TABS)[number]["tab"];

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
  tab?: string | string[];
  season?: number;
};

export function TitlePage({ title, meta, by, tagline, facts, tab, season }: Props) {
  const { mediaId, type } = title;
  const target = { mediaId };
  const tabs = TABS.filter((each) => each.tab !== "episodes" || type === "tv");
  const asked = season === undefined ? tab : "episodes";
  const shown: Tab = tabs.find((each) => each.tab === asked)?.tab ?? "overview";
  const path = mediaPath(type, title.providerId);
  const awaited = isAwaited(title);
  const comingOn = isUnreleased(title) ? title.releaseDate : null;

  return (
    <>
      <Ambient src={ambientOf(title)} tone={title} />
      <TitleHero
        title={title}
        meta={meta.flatMap((item) => (item ? String(item) : []))}
        by={by || null}
        tagline={tagline || null}
        comingOn={comingOn}
        awaited={awaited}
      />
      <div className={cn("tgrid", tonedClass(title))} style={toneStyle(title)}>
        <div className="tmain">
          <LinkTabs
            label="Parts of this page"
            className="tabs--parts"
            choices={tabs.map(({ tab: each, label, icon }) => ({
              href: each === "overview" ? path : `${path}?tab=${each}`,
              label,
              icon,
              current: each === shown,
            }))}
          />
          {shown === "overview" && (
            <>
              {!awaited && (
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
              {type === "tv" && (
                <Seasons show={{ mediaId, providerId: title.providerId, title: title.title }} />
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
                  <WhereToBuy
                    title={{ mediaId, title: title.title, releaseDate: title.releaseDate }}
                  />
                </section>
              )}
              {(type === "movie" || type === "tv") && <CastAndCrew mediaId={mediaId} />}
            </>
          )}
          {shown === "episodes" && (
            <Episodes
              show={{ mediaId, providerId: title.providerId, title: title.title }}
              season={season}
            />
          )}
          {shown === "related" && (
            <>
              <UniverseStrip mediaId={mediaId} />
              <MoreLikeThis mediaId={mediaId} />
            </>
          )}
        </div>
        <aside className="taside" aria-label="More about this title">
          <Facts
            type={type}
            facts={facts}
            overview={title.overview}
            title={title.title}
            providerId={title.providerId}
            releaseYear={title.releaseYear}
          />
          <Ratings mediaId={mediaId} />
          <CollectPanel title={title} />
        </aside>
      </div>
    </>
  );
}

type HeroProps = Pick<Props, "title"> &
  Pick<ComponentProps<typeof Hero>, "meta" | "by" | "tagline" | "comingOn" | "awaited">;

async function TitleHero({ title, ...shown }: HeroProps) {
  const { mediaId } = title;
  const queryClient = getQueryClient();
  const [universe, entry] = await Promise.all([
    getUniverseOf(mediaId),
    queryClient.fetchQuery(trpc.library.entry.queryOptions({ mediaId })),
  ]);
  return <Hero title={title} {...shown} universe={universe} entry={entry} />;
}

async function Ratings({ mediaId }: { mediaId: string }) {
  const queryClient = getQueryClient();
  const target = { mediaId };
  const [summary, followed] = await Promise.all([
    queryClient.fetchQuery(trpc.ratings.summary.queryOptions({ target })),
    queryClient.fetchQuery(trpc.ratings.fromFollowing.queryOptions({ target })),
  ]);
  return <RatingsPanel average={summary.average} count={summary.count} followed={followed} />;
}
