import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TilesBones } from "@/components/states/skeleton";
import { Avatar } from "@/components/ui/avatar";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { UniverseTile } from "@/components/universe/universe-tile";
import { creatorPath, tradeOf } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { universeProgress } from "@/lib/links";
import { requireSession } from "@/lib/session";
import { getMarksOfAll } from "@/lib/universes";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = {
  title: "Youniverses",
  description:
    "Books, films, shows, and games that tell one story, mapped across every medium they reach.",
};

/** Shown until a reviewer has linked two titles. Reviewers are pointed at where that is done. */
async function NoUniverses() {
  const canReview = await getQueryClient().fetchQuery(trpc.links.canReview.queryOptions());
  return (
    <div className="empty">
      <h2 className="d3">No Youniverses yet.</h2>
      <Link className="btn btn--primary" href={canReview ? "/admin/links" : "/search"}>
        {canReview ? "Review suggested links" : "Find a title"}
      </Link>
    </div>
  );
}

export default async function YouniversesPage({ searchParams }: PageProps<"/youniverses">) {
  await requireSession("/youniverses");
  const ofCreators = (await searchParams).tab === "creators";
  return (
    <div className="page">
      <PageHeader title="Youniverses" lede="Explore your favorite collections." />
      <LinkTabs
        label="Kind of Youniverse"
        choices={[
          { href: "/youniverses", label: "Stories", current: !ofCreators },
          { href: "/youniverses?tab=creators", label: "Creators", current: ofCreators },
        ]}
      />
      <div className="section--tight">
        <Suspense fallback={<TilesBones />}>{ofCreators ? <Creators /> : <Universes />}</Suspense>
      </div>
    </div>
  );
}

/**
 * The creators behind what the viewer has: anyone credited on three or more titles in their
 * library, each leading to everything that creator made.
 */
async function Creators() {
  const creators = await getQueryClient().fetchQuery(trpc.creators.mine.queryOptions());
  if (creators.length === 0) {
    return (
      <div className="empty">
        <h2 className="d3">No creators yet.</h2>
        <p>Creators with three or more titles in your library appear here.</p>
        <Link className="btn btn--primary" href="/search">
          Find a title
        </Link>
      </div>
    );
  }
  return (
    <ul className="creators">
      {creators.map((creator) => (
        <li key={`${creator.kind}:${creator.id}`}>
          <Link className="row" href={creatorPath(creator.kind, creator.id)}>
            <Avatar
              username={creator.name}
              name={creator.name}
              picture={creator.photoUrl}
              title={creator.name}
              size={48}
            />
            <span className="min-w-0">
              <span className="row__title">{creator.name}</span>
              <span className="row__sub block">
                {tradeOf(creator.knownFor) ?? "Creator"} · {pluralize(creator.titles, "title")} in
                your library
                {creator.finished > 0 && `, ${creator.finished} finished`}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Every universe as a tile, with how far through each the viewer is. */
async function Universes() {
  const universes = await getQueryClient().fetchQuery(trpc.links.universes.queryOptions());
  const { status } = await getMarksOfAll(
    universes.flatMap((universe) => universe.titles.map((title) => title.mediaId)),
  );

  return (
    <>
      {universes.length === 0 ? (
        <NoUniverses />
      ) : (
        <div className="tiles">
          {universes.map((universe) => (
            <UniverseTile
              key={universe.id}
              universe={universe}
              heading="h2"
              finished={universeProgress(universe.titles, status).finished}
            />
          ))}
        </div>
      )}
    </>
  );
}
