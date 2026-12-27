import type { Metadata } from "next";
import { CreatorPage } from "@/components/creators/creator-page";
import { personPath } from "@/lib/creators";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/creators/person/[id]">;

async function getPerson(params: Props["params"]) {
  const { id } = await params;
  return orNotFound(
    getQueryClient().fetchQuery(trpc.creators.get.queryOptions({ kind: "person", id })),
    personPath(id),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await getPerson(params);
  return { title: person.name, description: `Movies and shows ${person.name} worked on` };
}

export default async function PersonPage({ params, searchParams }: Props) {
  const [person, { type, role, sort, view, show }] = await Promise.all([
    getPerson(params),
    searchParams,
  ]);
  return (
    <CreatorPage
      creator={person}
      type={typeof type === "string" ? type : undefined}
      role={typeof role === "string" ? role : undefined}
      sort={typeof sort === "string" ? sort : undefined}
      view={typeof view === "string" ? view : undefined}
      show={typeof show === "string" ? show : undefined}
    />
  );
}
