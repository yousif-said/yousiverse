import type { Metadata } from "next";
import { NO_DATE, TitlePage } from "@/components/title/title-page";
import { formatDate, formatRuntime } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { type Asked, returnTo } from "@/lib/return-to";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

function getMovie(providerId: string, asked: Asked = {}) {
  return orNotFound(
    getQueryClient().fetchQuery(trpc.media.movie.queryOptions({ providerId })),
    returnTo(mediaPath("movie", providerId), asked, ["tab"]),
  );
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/movies/[id]">): Promise<Metadata> {
  const movie = await getMovie((await params).id, await searchParams);
  return {
    title: movie.title,
    description: movie.overview,
    ...previewOf(movie.title, movie.overview, movie),
  };
}

export default async function MoviePage({ params, searchParams }: PageProps<"/movies/[id]">) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const { tab } = asked;
  const movie = await getMovie(id, asked);
  const runtime = movie.runtimeMinutes ? formatRuntime(movie.runtimeMinutes) : null;

  return (
    <TitlePage
      title={{ ...movie, mediaId: movie.id, type: "movie", providerId: id }}
      meta={[movie.releaseYear ?? NO_DATE, runtime, movie.genres.slice(0, 2).join(", ")]}
      tagline={movie.tagline}
      tab={tab}
      facts={[
        { label: "Released", value: movie.releaseDate && formatDate(movie.releaseDate) },
        { label: "Runtime", value: runtime },
        { label: "Genres", value: movie.genres.join(", ") },
      ]}
    />
  );
}
