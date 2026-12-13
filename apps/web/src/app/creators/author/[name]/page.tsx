import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CreatorPage } from "@/components/creators/creator-page";
import { AUTHOR_KEY, authorPath } from "@/lib/creators";
import { requireSession } from "@/lib/session";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/creators/author/[name]">;

/**
 * An author goes by their Open Library key. An older address names them instead: it leads to
 * the author that name means, and to "not found" when it means nobody.
 */
async function getAuthor(params: Props["params"]) {
  const named = decodeURIComponent((await params).name).slice(0, 100);
  if (!AUTHOR_KEY.test(named)) {
    await requireSession(authorPath(named));
    const { key } = await getQueryClient().fetchQuery(
      trpc.creators.authorNamed.queryOptions({ name: named }),
    );
    if (!key) notFound();
    redirect(authorPath(key));
  }
  const author = await orNotFound(
    getQueryClient().fetchQuery(trpc.creators.get.queryOptions({ kind: "author", id: named })),
    authorPath(named),
  );
  // Open Library merges duplicate authors; keep one address for each.
  if (author.id !== named) redirect(authorPath(author.id));
  return author;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const author = await getAuthor(params);
  return { title: author.name, description: `Books by ${author.name}.` };
}

/** An author: their Youniverse. */
export default async function AuthorPage({ params, searchParams }: Props) {
  const [author, { type, role }] = await Promise.all([getAuthor(params), searchParams]);
  return (
    <CreatorPage
      creator={author}
      type={typeof type === "string" ? type : undefined}
      role={typeof role === "string" ? role : undefined}
    />
  );
}
