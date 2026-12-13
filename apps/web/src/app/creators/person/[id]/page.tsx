import type { Metadata } from "next";
import { TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { Avatar } from "@/components/ui/avatar";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { personPath, tradeOf } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/creators/person/[id]">;

async function getPerson(params: Props["params"]) {
  const { id } = await params;
  return orNotFound(
    getQueryClient().fetchQuery(trpc.catalog.person.queryOptions({ id })),
    personPath(id),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await getPerson(params);
  return { title: person.name, description: `Movies and shows ${person.name} worked on.` };
}

/** Someone who makes films and shows, and what they made, what they are known for first. */
export default async function PersonPage({ params }: Props) {
  const person = await getPerson(params);
  const trade = tradeOf(person.knownFor);

  return (
    <div className="page">
      <Crumb href="/search">Search</Crumb>
      <PageHeader
        size="item"
        title={person.name}
        eyebrow={
          <Avatar
            username={person.name}
            name={person.name}
            picture={person.photoUrl}
            title={person.name}
            size={72}
          />
        }
        lede={`${trade ?? "Creator"}. ${pluralize(person.credits.length, "title")}, from TMDB.`}
      />
      {person.credits.length === 0 ? (
        <div className="empty">
          <p>No movies or shows are listed for {person.name}.</p>
        </div>
      ) : (
        <Wall>
          {person.credits.map((credit) => (
            <TitleCard
              key={`${credit.type}:${credit.providerId}`}
              title={credit}
              status={credit.status}
              meta={<YearMeta title={credit} />}
              why={credit.roles.join(", ")}
            />
          ))}
        </Wall>
      )}
    </div>
  );
}
