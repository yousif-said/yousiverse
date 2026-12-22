import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TilesBones } from "@/components/states/skeleton";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SuggestUniverseDialog } from "@/components/universe/suggest-universe-dialog";
import { CreatorSearchGrid, UniverseSearchGrid } from "@/components/universe/universe-search-grid";
import { universeProgress } from "@/lib/links";
import { requireSession } from "@/lib/session";
import { getMarksOfAll } from "@/lib/universes";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = {
  title: "Youniverses",
  description: "Explore how movies, shows, games, and books connect across franchises and creators",
};

async function NoUniverses() {
  const canReview = await getQueryClient().fetchQuery(trpc.links.canReview.queryOptions());
  return (
    <div className="empty">
      <h2 className="d3">No Youniverses yet</h2>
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
      <PageHeader
        title="Youniverses"
        lede="Explore how movies, shows, games, and books connect across franchises and creators"
        actions={ofCreators ? undefined : <SuggestUniverseDialog />}
      />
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

async function Creators() {
  const queryClient = getQueryClient();
  const [creators, canReview] = await Promise.all([
    queryClient.fetchQuery(trpc.creators.featured.queryOptions()),
    queryClient.fetchQuery(trpc.links.canReview.queryOptions()),
  ]);
  if (creators.length === 0) {
    return (
      <div className="empty">
        <h2 className="d3">No creators yet</h2>
        {canReview && (
          <Link className="btn btn--primary" href="/admin/creators">
            Choose creators
          </Link>
        )}
      </div>
    );
  }
  return <CreatorSearchGrid items={creators} />;
}

async function Universes() {
  const universes = await getQueryClient().fetchQuery(trpc.links.universes.queryOptions());
  const { status } = await getMarksOfAll(
    universes.flatMap((universe) => universe.titles.map((title) => title.mediaId)),
  );

  if (universes.length === 0) return <NoUniverses />;
  return (
    <UniverseSearchGrid
      items={universes.map((universe) => ({
        ...universe,
        finished: universeProgress(universe.titles, status).finished,
      }))}
    />
  );
}
