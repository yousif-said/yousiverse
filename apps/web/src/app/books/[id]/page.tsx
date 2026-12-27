import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Fragment } from "react";
import { NO_DATE, TitlePage } from "@/components/title/title-page";
import { authorPath } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { type Asked, returnTo } from "@/lib/return-to";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

async function getBook(providerId: string, asked: Asked = {}) {
  const book = await orNotFound(
    getQueryClient().fetchQuery(trpc.media.book.queryOptions({ providerId })),
    returnTo(mediaPath("book", providerId), asked, ["tab"]),
  );
  if (book.providerId && book.providerId !== providerId) {
    redirect(mediaPath("book", book.providerId));
  }
  return book;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/books/[id]">): Promise<Metadata> {
  const book = await getBook((await params).id, await searchParams);
  return {
    title: book.title,
    description: book.overview,
    ...previewOf(book.title, book.overview, book),
  };
}

export default async function BookPage({ params, searchParams }: PageProps<"/books/[id]">) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const { tab } = asked;
  const book = await getBook(id, asked);
  const length = book.pageCount ? pluralize(book.pageCount, "page") : null;
  const authors = await getQueryClient().fetchQuery(
    trpc.creators.ofTitle.queryOptions({ mediaId: book.id }),
  );

  return (
    <TitlePage
      title={{ ...book, mediaId: book.id, type: "book", providerId: id }}
      meta={[book.releaseYear ?? NO_DATE, length, book.genres.slice(0, 2).join(", ")]}
      by={
        authors.length === 0
          ? book.authors.join(" and ")
          : authors.map((author, index) => (
              <Fragment key={author.id}>
                {index > 0 && " and "}
                <Link href={authorPath(author.id)}>{author.name}</Link>
              </Fragment>
            ))
      }
      tab={tab}
      facts={[
        { label: "Author", value: book.authors.join(", ") },
        { label: "First published", value: book.releaseYear },
        { label: "Length", value: length },
        { label: "Subjects", value: book.genres.join(", ") },
      ]}
    />
  );
}
