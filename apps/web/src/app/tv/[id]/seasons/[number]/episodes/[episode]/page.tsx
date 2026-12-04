import { imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WatchedButton } from "@/components/title/episodes-watched";
import { RatingDial } from "@/components/title/rating-dial";
import { RatingDraft } from "@/components/title/rating-draft";
import { Reviews } from "@/components/title/reviews";
import { Ambient } from "@/components/ui/ambient";
import { Icon } from "@/components/ui/icon";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { midSentence, untilLabel, usToday } from "@/lib/days";
import { formatDate, formatRuntime } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { tonedClass, toneStyle } from "@/lib/titles";
import { getQueryClient, orNotFound, trpc } from "@/trpc/server";

type Props = PageProps<"/tv/[id]/seasons/[number]/episodes/[episode]">;

async function getEpisode(params: Props["params"]) {
  const { id, number, episode } = await params;
  if (!/^\d{1,5}$/.test(number) || !/^\d{1,5}$/.test(episode)) notFound();
  return orNotFound(
    getQueryClient().fetchQuery(
      trpc.media.episode.queryOptions({
        providerId: id,
        seasonNumber: Number(number),
        episodeNumber: Number(episode),
      }),
    ),
    `${mediaPath("tv", id)}/seasons/${number}/episodes/${episode}`,
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const episode = await getEpisode(params);
  return { title: `${episode.show.title}: ${episode.name}`, description: episode.overview };
}

export default async function EpisodePage({ params }: Props) {
  const episode = await getEpisode(params);
  const { show, season } = episode;
  const showPath = mediaPath("tv", show.providerId);
  type Neighbor = { seasonNumber: number; episodeNumber: number };
  const episodePath = (to: Neighbor) =>
    `${showPath}/seasons/${to.seasonNumber}/episodes/${to.episodeNumber}`;
  // An episode in another season says which, so the step across is no surprise.
  const neighborLabel = (to: Neighbor) =>
    to.seasonNumber === season.seasonNumber
      ? `Episode ${to.episodeNumber}`
      : `Season ${to.seasonNumber}, episode ${to.episodeNumber}`;
  const target = { episodeId: episode.id };
  const aired = episode.airDate !== null && episode.airDate <= usToday();
  const picture = episode.stillUrl ?? show.backdropUrl;

  const watched = aired
    ? await getQueryClient().fetchQuery(
        trpc.library.watchedEpisodes.queryOptions({ mediaId: show.mediaId }),
      )
    : null;

  return (
    <>
      <Ambient src={picture} />
      <div className={cn("page page--narrow", tonedClass(show))} style={toneStyle(show)}>
        <Crumb href={showPath}>{show.title}</Crumb>
        <div className="episode">
          {picture && (
            <div className="art art--tv art--still">
              {/* biome-ignore lint/performance/noImgElement: the provider's CDN already serves sized images, so Next's optimizer would only add cost. */}
              <img src={imageAt(picture, "large", "wide")} alt="" fetchPriority="high" />
            </div>
          )}
          <PageHeader
            size="item"
            title={episode.name}
            eyebrow={
              <span className="label">
                {season.seasonNumber === 0
                  ? `Special ${episode.episodeNumber}`
                  : `Season ${season.seasonNumber}, episode ${episode.episodeNumber}`}
              </span>
            }
            actions={
              watched && (
                <WatchedButton
                  episodeId={episode.id}
                  episodeNumber={episode.episodeNumber}
                  watched={watched.includes(episode.id)}
                />
              )
            }
          >
            <p className="dim">
              {episode.airDate ? (
                <span className="mono">{formatDate(episode.airDate)}</span>
              ) : (
                "Date to be announced"
              )}
              {episode.runtimeMinutes ? (
                <>
                  {" · "}
                  <span className="mono">{formatRuntime(episode.runtimeMinutes)}</span>
                </>
              ) : null}
            </p>
          </PageHeader>

          {aired ? (
            <RatingDraft>
              <div className="verdict">
                <RatingDial target={target} alsoDone="Episode marked watched" friends={false} />
                <Reviews
                  target={target}
                  heading="Reviews of this episode"
                  hint="Episode reviews are separate from the show's."
                />
              </div>
            </RatingDraft>
          ) : (
            <div className="note">
              <Icon name="clock" />
              <span>
                {episode.airDate
                  ? `This episode airs ${midSentence(untilLabel(episode.airDate))}.`
                  : "This episode has no air date yet."}{" "}
                You can rate it once it is out.
              </span>
            </div>
          )}

          {episode.overview && <p className="prose">{episode.overview}</p>}

          <nav className="episode__nav" aria-label="Episodes either side of this one">
            {episode.previous === null ? (
              <span />
            ) : (
              <Link className="btn btn--soft" href={episodePath(episode.previous)}>
                <Icon name="chev-l" size="sm" />
                {neighborLabel(episode.previous)}
              </Link>
            )}
            {episode.next !== null && (
              <Link className="btn btn--soft" href={episodePath(episode.next)}>
                {neighborLabel(episode.next)}
                <Icon name="chev-r" size="sm" />
              </Link>
            )}
          </nav>
        </div>
      </div>
    </>
  );
}
