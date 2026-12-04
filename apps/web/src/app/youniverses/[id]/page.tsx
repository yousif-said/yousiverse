import { cn } from "cn";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Meter } from "@/components/media/score";
import { Ambient } from "@/components/ui/ambient";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { TypeFilter } from "@/components/ui/type-filter";
import { NameUniverse } from "@/components/universe/name-universe";
import { UniverseList } from "@/components/universe/universe-list";
import { UniverseMap } from "@/components/universe/universe-map";
import { WantTheRest } from "@/components/universe/want-the-rest";
import type { LibraryStatus } from "@/lib/library";
import { pageLead, type Universe, universePath, universeProgress } from "@/lib/links";
import { MEDIA_TYPES } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { requireSession } from "@/lib/session";
import { ambientOf, tonedClass, toneStyle } from "@/lib/titles";
import { typesFrom, withTypes } from "@/lib/type-filter";
import type { Statuses } from "@/lib/universe-layout";
import { getMarksOfAll } from "@/lib/universes";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

function getUniverse(id: string) {
  return orNotFound(
    getQueryClient().fetchQuery(trpc.links.universe.queryOptions({ id })),
    `/youniverses/${id}`,
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/youniverses/[id]">): Promise<Metadata> {
  const universe = await getUniverse((await params).id);
  return {
    title: `${universe.name} Youniverse`,
    description: universe.description,
    ...previewOf(`${universe.name} Youniverse`, universe.description, universe.titles[0]),
  };
}

function wantLabel(missing: number, total: number): string {
  if (missing === total) return `Want all ${total}`;
  return missing === 1 ? "Want the other one" : `Want the other ${missing}`;
}

type ProgressProps = {
  universe: Universe;
  status: Map<string, LibraryStatus>;
};

/** How far the person is through the universe, and one button to want the rest of it. */
function Progress({ universe, status }: ProgressProps) {
  const { titles } = universe;
  const { total, finished, started, wanted } = universeProgress(titles, status);
  const missing = titles.filter((title) => !status.has(title.mediaId));
  return (
    <div className="match" style={{ "--ring-c": "var(--tone)" } as CSSProperties}>
      <Meter value={(finished / total) * 100} />
      <div>
        <b>
          {finished} of {total}
        </b>
        <div className="hint" style={{ marginTop: 4 }}>
          finished by you
          {started > 0 && `, ${started} in progress`}
          {wanted > 0 && `, ${wanted} wanted`}
        </div>
      </div>
      {missing.length > 0 && (
        <WantTheRest
          universeName={universe.name}
          mediaIds={missing.map((title) => title.mediaId)}
          label={wantLabel(missing.length, total)}
        />
      )}
    </div>
  );
}

export default async function UniversePage({
  params,
  searchParams,
}: PageProps<"/youniverses/[id]">) {
  const { id } = await params;
  const { types, view } = await searchParams;
  // First and alone: the queries below run together, and any of them could refuse first.
  await requireSession(`/youniverses/${id}`);
  const queryClient = getQueryClient();
  const [universe, canReview] = await Promise.all([
    getUniverse(id),
    queryClient.fetchQuery(trpc.links.canReview.queryOptions()),
  ]);
  const { titles } = universe;
  const mediaIds = titles.map((title) => title.mediaId);
  const [marks, averages] = await Promise.all([
    getMarksOfAll(mediaIds),
    queryClient.fetchQuery(trpc.ratings.averages.queryOptions({ mediaIds })),
  ]);
  const offered = MEDIA_TYPES.filter((type) => titles.some((title) => title.type === type));
  // A type the universe has none of is passed over, as if it had not been asked for.
  const chosen = typesFrom(types).filter((type) => offered.includes(type));
  const shown =
    chosen.length === 0 ? titles : titles.filter((title) => chosen.includes(title.type));
  const status: Statuses = Object.fromEntries(marks.status);
  const shownView = view === "map" || view === "list" ? view : "auto";
  const lead = pageLead(titles);

  return (
    <>
      <Ambient src={lead && ambientOf(lead)} />
      <div className={cn("page", tonedClass(lead))} style={toneStyle(lead)}>
        <Crumb href="/youniverses">Youniverses</Crumb>
        <PageHeader
          size="item"
          title={universe.name}
          eyebrow={
            <span className="label">
              <Icon name="orbit" size="sm" /> Youniverse
            </span>
          }
          lede={universe.description}
          actions={<Progress universe={universe} status={marks.status} />}
        >
          {canReview && (
            <div>
              <NameUniverse
                mediaId={universe.id}
                name={universe.name}
                description={universe.description}
              />
            </div>
          )}
        </PageHeader>

        {/* With no choice made, a computer opens the map and a phone the list (universe.css). */}
        <section className="section looks" data-view={shownView} aria-label="Titles">
          <LinkSegmented
            label="Show as"
            className="looks__switch"
            choices={[
              {
                href: `${universePath(id)}?view=map`,
                label: "Map",
                icon: "grid",
                current: shownView === "map",
              },
              {
                href: withTypes(`${universePath(id)}?view=list`, chosen),
                label: "List",
                icon: "list",
                current: shownView === "list",
              },
            ]}
          />
          <div className="looks__pane looks__pane--map">
            <UniverseMap universe={universe} status={status} />
          </div>
          <div className="looks__pane looks__pane--list">
            <TypeFilter
              offered={offered}
              chosen={chosen}
              hrefFor={(next) =>
                withTypes(
                  `${universePath(id)}${shownView === "auto" ? "" : `?view=${shownView}`}`,
                  next,
                )
              }
              label="Show only some kinds of title"
            />
            <UniverseList
              universe={universe}
              shown={shown}
              status={status}
              rating={Object.fromEntries(marks.rating)}
              average={Object.fromEntries(averages.map((row) => [row.mediaId, row.average]))}
            />
          </div>
        </section>
      </div>
    </>
  );
}
