import type { Metadata } from "next";
import { Suspense } from "react";
import { TilesBones } from "@/components/states/skeleton";
import { ClubTile } from "@/components/together/club-tile";
import { StartClubButton } from "@/components/together/start-club-button";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Clubs" };

export default async function ClubsPage() {
  await requireSession("/clubs");

  return (
    <div className="page">
      <PageHeader
        title="Clubs"
        lede="A group around some kinds of titles: a book club, a film club, a club for everything. Each keeps to the kinds its admin chose."
        actions={<StartClubButton />}
      />
      <Suspense fallback={<TilesBones count={3} />}>
        <Clubs />
      </Suspense>
    </div>
  );
}

/** The person's own clubs, then the public clubs they have not joined. */
async function Clubs() {
  const queryClient = getQueryClient();
  const [mine, publicClubs] = await Promise.all([
    queryClient.fetchQuery(trpc.clubs.mine.queryOptions()),
    queryClient.fetchQuery(trpc.clubs.discover.queryOptions()),
  ]);
  const joined = new Set(mine.map((club) => club.id));
  const toJoin = publicClubs.filter((club) => !joined.has(club.id));

  return (
    <>
      <section aria-labelledby="your-clubs-h">
        <SectionHead title="Your clubs" id="your-clubs-h" />
        {mine.length === 0 ? (
          <div className="empty">
            You are not in any clubs yet. Start one, or join one of the public clubs below.
          </div>
        ) : (
          <div className="tiles">
            {mine.map((club) => (
              <ClubTile key={club.id} club={club} joined />
            ))}
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="open-clubs-h">
        <SectionHead title="Open to join" id="open-clubs-h" sub="Public clubs anyone can find" />
        {toJoin.length === 0 ? (
          <div className="empty">
            {publicClubs.length === 0
              ? "There are no public clubs yet."
              : "You have joined every public club. Start one of your own from the button above."}
          </div>
        ) : (
          <div className="tiles">
            {toJoin.map((club) => (
              <ClubTile key={club.id} club={club} joined={false} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
