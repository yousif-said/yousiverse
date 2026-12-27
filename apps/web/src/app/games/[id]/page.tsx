import type { Metadata } from "next";
import { NO_DATE, TitlePage } from "@/components/title/title-page";
import { formatDate } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { previewOf } from "@/lib/preview";
import { type Asked, returnTo } from "@/lib/return-to";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

function getGame(providerId: string, asked: Asked = {}) {
  return orNotFound(
    getQueryClient().fetchQuery(trpc.media.game.queryOptions({ providerId })),
    returnTo(mediaPath("game", providerId), asked, ["tab"]),
  );
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/games/[id]">): Promise<Metadata> {
  const game = await getGame((await params).id, await searchParams);
  return {
    title: game.title,
    description: game.overview,
    ...previewOf(game.title, game.overview, game),
  };
}

export default async function GamePage({ params, searchParams }: PageProps<"/games/[id]">) {
  const [{ id }, asked] = await Promise.all([params, searchParams]);
  const { tab } = asked;
  const game = await getGame(id, asked);

  return (
    <TitlePage
      title={{ ...game, mediaId: game.id, type: "game", providerId: id }}
      meta={[
        game.releaseYear ?? NO_DATE,
        game.platforms.slice(0, 4).join(", "),
        game.genres.slice(0, 2).join(", "),
      ]}
      by={game.developers.join(" and ")}
      tab={tab}
      facts={[
        { label: "Released", value: game.releaseDate && formatDate(game.releaseDate) },
        { label: "Developer", value: game.developers.join(", ") },
        { label: "Publisher", value: game.publishers.join(", ") },
        { label: "Platforms", value: game.platforms.join(", ") },
        { label: "Genres", value: game.genres.join(", ") },
      ]}
    />
  );
}
