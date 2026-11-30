import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Average, Meter, Score } from "@/components/media/score";
import { WantButton } from "@/components/media/want-button";
import { Ambient } from "@/components/ui/ambient";
import { Icon } from "@/components/ui/icon";
import { Crumb } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { TypeFilter } from "@/components/ui/type-filter";
import { NameUniverse } from "@/components/universe/name-universe";
import { UniverseMap } from "@/components/universe/universe-map";
import { WantTheRest } from "@/components/universe/want-the-rest";
import { type LibraryStatus, STATUS_ICONS, statusLabel } from "@/lib/library";
import {
  directRelations,
  pageLead,
  type Relation,
  type Universe,
  type UniverseTitle,
  universePath,
  universeProgress,
} from "@/lib/links";
import { MEDIA_TYPES, mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { requireSession } from "@/lib/session";
import { ambientOf, tonedClass, toneStyle } from "@/lib/titles";
import { typesFrom, withTypes } from "@/lib/type-filter";
import { getMarksOfAll } from "@/lib/universes";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

/** In release order, what came after a title is plain from the list itself, so only what led to it is named. */
const NAMED_RELATIONS: ReadonlySet<Relation> = new Set(["Based on", "Before this"]);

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
    title: `${universe.name} universe`,
    description: universe.description,
    ...previewOf(`${universe.name} universe`, universe.description, universe.titles[0]),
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
          finished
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

/** What a title is to the titles it is linked to: the lines of the map, in words. */
function Relations({ universe, title }: { universe: Universe; title: UniverseTitle }) {
  const relations = directRelations(universe.links, universe.titles, title.mediaId).filter(
    ({ relation }) => NAMED_RELATIONS.has(relation),
  );
  if (relations.length === 0) return null;
  return (
    <p className="rank__note rank__rels">
      {relations.map(({ relation, titles }) => (
        <span key={relation} className="rank__rel">
          <span className="label">{relation}</span>
          {titles.map((other, index) => (
            <span key={other.mediaId}>
              <Medium type={other.type} label={false} />
              {other.title}
              {index < titles.length - 1 && ","}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}

export default async function UniversePage({
  params,
  searchParams,
}: PageProps<"/youniverses/[id]">) {
  const { id } = await params;
  const { types } = await searchParams;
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
  const averageOf = new Map(averages.map((rating) => [rating.mediaId, rating.average]));
  const lead = pageLead(titles);

  return (
    <>
      <Ambient src={lead && ambientOf(lead)} />
      <div className={cn("page", tonedClass(lead))} style={toneStyle(lead)}>
        <Crumb href="/youniverses">Youniverses</Crumb>
        <header className="ph" style={{ marginTop: 14 }}>
          <div className="ph__text">
            <span className="label">
              <Icon name="orbit" size="sm" /> Story universe
            </span>
            <h1 className="d1">{universe.name}</h1>
            {universe.description && <p className="lede">{universe.description}</p>}
            {canReview && (
              <div>
                <NameUniverse
                  mediaId={universe.id}
                  name={universe.name}
                  description={universe.description}
                  named={universe.named}
                />
              </div>
            )}
          </div>
          <Progress universe={universe} status={marks.status} />
        </header>

        <UniverseMap universe={universe} status={marks.status} />

        <section className="section" aria-labelledby="order-h">
          <SectionHead id="order-h" title="In release order" />
          <TypeFilter
            offered={offered}
            chosen={chosen}
            hrefFor={(next) => withTypes(universePath(id), next)}
            label="Show only some kinds of title"
          />
          <ol style={{ marginTop: offered.length > 1 ? 16 : undefined }}>
            {shown.map((title, index) => {
              const status = marks.status.get(title.mediaId);
              return (
                <li key={title.mediaId} className="rank">
                  <span className="rank__n">{index + 1}</span>
                  <Thumb title={title} decorative />
                  <div className="min-w-0">
                    <Link
                      className="row__title"
                      href={mediaPath(title.type, title.providerId)}
                      style={{ display: "block", fontSize: 16 }}
                    >
                      {title.title}
                    </Link>
                    <div className="row__sub">
                      <Medium type={title.type} />
                      <span>{title.releaseYear ?? "TBA"}</span>
                      <Average value={averageOf.get(title.mediaId)} />
                    </div>
                    <Relations universe={universe} title={title} />
                  </div>
                  <div className="row__end">
                    <Score value={marks.rating.get(title.mediaId)} />
                    {status ? (
                      <span className="chip">
                        <Icon name={STATUS_ICONS[status]} size="sm" />
                        {statusLabel(status, title.type)}
                      </span>
                    ) : (
                      <WantButton mediaId={title.mediaId} type={title.type} title={title.title} />
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </>
  );
}
