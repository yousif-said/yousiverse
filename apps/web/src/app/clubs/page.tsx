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
        lede="Pick and discuss titles with others."
        actions={<StartClubButton />}
      />
      <Suspense fallback={<TilesBones />}>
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
            <p>No clubs yet</p>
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
        <SectionHead title="Open to join" id="open-clubs-h" />
        {toJoin.length === 0 ? (
          <div className="empty">
            <p>
              {publicClubs.length === 0
                ? "No public clubs yet"
                : "You have joined every public club"}
            </p>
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
