import type { Metadata } from "next";
import { NO_DATE, TitlePage } from "@/components/title/title-page";
import { usToday } from "@/lib/days";
import { formatDate, pluralize } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { type Asked, returnTo } from "@/lib/return-to";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

const OVER = ["Ended", "Canceled"];

function getTvShow(providerId: string, asked: Asked = {}) {
  return orNotFound(
    getQueryClient().fetchQuery(trpc.media.tvShow.queryOptions({ providerId })),
    returnTo(mediaPath("tv", providerId), asked, ["tab", "season"]),
  );
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/tv/[id]">): Promise<Metadata> {
  const show = await getTvShow((await params).id, await searchParams);
  return {
    title: show.title,
    description: show.overview,
    ...previewOf(show.title, show.overview, show),
  };
}

export default async function TvShowPage({ params, searchParams }: PageProps<"/tv/[id]">) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const { season, tab } = asked;
  const show = await getTvShow(id, asked);
  const seasonCount = show.seasons.filter(
    ({ seasonNumber, episodeCount }) => seasonNumber > 0 && episodeCount > 0,
  ).length;
  const running =
    !OVER.includes(show.status ?? "") && show.releaseDate !== null && show.releaseDate <= usToday();

  return (
    <TitlePage
      title={{ ...show, mediaId: show.id, type: "tv", providerId: id }}
      meta={[
        show.releaseYear ? `${show.releaseYear}${running ? " to now" : ""}` : NO_DATE,
        seasonCount > 0 && pluralize(seasonCount, "season"),
        show.genres.slice(0, 2).join(", "),
      ]}
      tagline={show.tagline}
      facts={[
        { label: "First aired", value: show.releaseDate && formatDate(show.releaseDate) },
        { label: "Status", value: show.status?.replace("Returning Series", "Returning") },
        { label: "Seasons", value: seasonCount },
        { label: "Genres", value: show.genres.join(", ") },
      ]}
      tab={tab}
      season={typeof season === "string" && /^\d{1,4}$/.test(season) ? Number(season) : undefined}
    />
  );
}
