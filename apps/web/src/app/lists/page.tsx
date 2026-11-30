import type { Metadata } from "next";
import { Suspense } from "react";
import { TilesBones } from "@/components/states/skeleton";
import { ListDialog } from "@/components/together/list-dialog";
import { ListTile } from "@/components/together/list-tile";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Lists" };

export default async function ListsPage() {
  await requireSession("/lists");
  return (
    <div className="page">
      <PageHeader
        title="Lists"
        lede="Any mix of movies, shows, games, and books, in the order you put them."
        actions={<ListDialog />}
      />
      <Suspense fallback={<TilesBones count={3} />}>
        <Lists />
      </Suspense>
    </div>
  );
}

/** The person's own lists, the lists made by people they follow, then public lists by anyone else. */
async function Lists() {
  const queryClient = getQueryClient();
  const [mine, fromFollowing, fromEveryone] = await Promise.all([
    queryClient.fetchQuery(trpc.lists.mine.queryOptions()),
    queryClient.fetchQuery(trpc.lists.fromFollowing.queryOptions()),
    queryClient.fetchQuery(trpc.lists.discover.queryOptions()),
  ]);

  return (
    <>
      <section aria-labelledby="your-lists-h">
        <SectionHead title="Your lists" id="your-lists-h" />
        {mine.length === 0 ? (
          <div className="empty">
            You have no lists yet. Make one, then add titles to it from their own pages.
          </div>
        ) : (
          <div className="tiles">
            {mine.map((list) => (
              <ListTile key={list.id} list={list} />
            ))}
          </div>
        )}
      </section>
      {fromFollowing.length > 0 && (
        <section className="section" aria-labelledby="followed-lists-h">
          <SectionHead title="From people you follow" id="followed-lists-h" />
          <div className="tiles">
            {fromFollowing.map((list) => (
              <ListTile key={list.id} list={list} />
            ))}
          </div>
        </section>
      )}
      {fromEveryone.length > 0 && (
        <section className="section" aria-labelledby="discovered-lists-h">
          <SectionHead
            title="From everyone"
            id="discovered-lists-h"
            sub="Public lists by people you do not follow"
          />
          <div className="tiles">
            {fromEveryone.map((list) => (
              <ListTile key={list.id} list={list} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
