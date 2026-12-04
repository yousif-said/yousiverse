import type { Metadata } from "next";
import Link from "next/link";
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
        lede={
          <>
            Your personal lists to organize titles. To choose titles with other people,{" "}
            <Link className="link" href="/clubs">
              join a club
            </Link>
            .
          </>
        }
        actions={<ListDialog />}
      />
      <Suspense fallback={<TilesBones />}>
        <Lists />
      </Suspense>
    </div>
  );
}

/** The person's own lists, then the lists made by people they follow. */
async function Lists() {
  const queryClient = getQueryClient();
  const [mine, fromFollowing] = await Promise.all([
    queryClient.fetchQuery(trpc.lists.mine.queryOptions()),
    queryClient.fetchQuery(trpc.lists.fromFollowing.queryOptions()),
  ]);

  return (
    <>
      <section aria-labelledby="your-lists-h">
        <SectionHead title="Your lists" id="your-lists-h" />
        {mine.length === 0 ? (
          <div className="empty">
            <p>No lists yet</p>
          </div>
        ) : (
          <div className="tiles">
            {mine.map((list, index) => (
              <ListTile key={list.id} list={list} lead={index === 0 && list.artwork.length > 0} />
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
    </>
  );
}
