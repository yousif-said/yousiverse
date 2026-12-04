import type { Metadata } from "next";
import { TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { authorPath } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

type Props = PageProps<"/creators/author/[name]">;

const nameFrom = async (params: Props["params"]) =>
  decodeURIComponent((await params).name).slice(0, 100);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = await nameFrom(params);
  return { title: name, description: `Books by ${name}.` };
}

/** An author's books that have an English edition, the most widely published first. */
export default async function AuthorPage({ params }: Props) {
  const name = await nameFrom(params);
  await requireSession(authorPath(name));
  const author = await getQueryClient().fetchQuery(trpc.catalog.author.queryOptions({ name }));

  return (
    <div className="page">
      <Crumb href="/search">Search</Crumb>
      <PageHeader
        size="item"
        title={author.name}
        lede={`Author. ${pluralize(author.books.length, "book")}, from Open Library.`}
      />
      {author.books.length === 0 ? (
        <div className="empty">
          <p>No books by {author.name} were found. Check the spelling of the name.</p>
        </div>
      ) : (
        <Wall>
          {author.books.map((book) => (
            <TitleCard
              key={book.providerId}
              title={book}
              status={book.status}
              meta={<YearMeta title={book} />}
            />
          ))}
        </Wall>
      )}
    </div>
  );
}
