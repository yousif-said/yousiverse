import { Input } from "@yousiverse/ui/components/input";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { searchCreators } from "@/components/find/search-results";
import { AddCreatorButton, RemoveCreatorButton } from "@/components/review/creator-choice";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { type CreatorKind, creatorLine, creatorPath, tradeOf } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Creators" };

const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 100);

type RowProps = {
  creator: { kind: CreatorKind; id: string; name: string; photoUrl?: string | null };
  line: string;
  children: React.ReactNode;
};

function CreatorRow({ creator, line, children }: RowProps) {
  const href = creatorPath(creator.kind, creator.id);
  return (
    <li className="person">
      <Link href={href} aria-hidden="true" tabIndex={-1}>
        <Avatar
          username={creator.name}
          name={creator.name}
          picture={creator.photoUrl}
          title={creator.name}
          size={40}
        />
      </Link>
      <Link href={href}>
        <b>{creator.name}</b>
        <span>{line}</span>
      </Link>
      {children}
    </li>
  );
}

async function Found({ query, chosen }: { query: string; chosen: Set<string> }) {
  const { people, authors } = await searchCreators(query);
  const found = [
    ...people.map((person) => ({
      kind: "person" as const,
      id: person.id,
      name: person.name,
      photoUrl: person.photoUrl,
      line: creatorLine(person),
    })),
    ...authors.flatMap((author) =>
      author.key
        ? { kind: "author" as const, id: author.key, name: author.name, line: "Author" }
        : [],
    ),
  ];
  if (found.length === 0) {
    return (
      <p className="hint" role="status">
        No creators match “{query}”
      </p>
    );
  }
  return (
    <ul aria-label="Results">
      {found.map(({ line, ...creator }) => (
        <CreatorRow key={`${creator.kind}:${creator.id}`} creator={creator} line={line}>
          {chosen.has(`${creator.kind}:${creator.id}`) ? (
            <span className="chip">
              <Icon name="check" size="sm" />
              Added
            </span>
          ) : (
            <AddCreatorButton kind={creator.kind} id={creator.id} name={creator.name} />
          )}
        </CreatorRow>
      ))}
    </ul>
  );
}

export default async function ChooseCreatorsPage({ searchParams }: PageProps<"/admin/creators">) {
  const query = queryOf((await searchParams).q);
  await requireSession("/admin/creators");
  const queryClient = getQueryClient();

  if (!(await queryClient.fetchQuery(trpc.links.canReview.queryOptions()))) notFound();

  const creators = await queryClient.fetchQuery(trpc.creators.featured.queryOptions());
  const chosen = new Set(creators.map((creator) => `${creator.kind}:${creator.id}`));

  return (
    <div className="page page--narrow">
      <Crumb href="/admin">Moderation</Crumb>
      <PageHeader
        title="Creators"
        lede="Whoever you add is shown to everyone on the Youniverses page"
      />
      <form action="/admin/creators" className="field askbar">
        <label htmlFor="creator-q">Add a creator</label>
        <div className="askbar__row">
          <Input
            id="creator-q"
            name="q"
            required
            maxLength={100}
            defaultValue={query}
            placeholder="Search by name"
            autoComplete="off"
          />
          <button type="submit" className="btn btn--soft">
            Search
          </button>
        </div>
      </form>
      {query && (
        <div className="panel askbar__found">
          <Suspense key={query} fallback={<p className="hint">Searching…</p>}>
            <Found query={query} chosen={chosen} />
          </Suspense>
        </div>
      )}

      {creators.length === 0 ? (
        <div className="empty">
          <p>No creators chosen yet</p>
        </div>
      ) : (
        <section className="section" aria-labelledby="chosen-h">
          <SectionHead id="chosen-h" title="Chosen" sub={pluralize(creators.length, "creator")} />
          <ul className="chosen">
            {creators.map((creator) => (
              <CreatorRow
                key={`${creator.kind}:${creator.id}`}
                creator={creator}
                line={`${tradeOf(creator.knownFor) ?? "Creator"} · ${pluralize(creator.titles, "title")}`}
              >
                <RemoveCreatorButton kind={creator.kind} id={creator.id} name={creator.name} />
              </CreatorRow>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
