import { imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import Link from "next/link";
import { Fragment } from "react";
import { Artwork } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Meter } from "@/components/media/score";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { daysBetween, shortDate, usToday } from "@/lib/days";
import { pluralize } from "@/lib/format";
import type { LibraryEntry } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { type TitleArt, tonedClass, toneStyle } from "@/lib/titles";
import { universePath } from "@/lib/universes";
import type { FollowedRating } from "./friends-panel";
import { ProgressLine } from "./progress";
import { RecommendButton } from "./recommend-button";
import { StatusControl } from "./status-control";

const RELEASE_LABELS: Record<MediaType, string> = {
  movie: "In theaters",
  tv: "Premieres",
  game: "Out",
  book: "Out",
};

type Props = {
  title: TitleArt & { mediaId: string };

  meta: string[];

  by: React.ReactNode;
  tagline: string | null;

  comingOn: string | null;

  average: number | null;
  ratingCount: number;

  followed: FollowedRating[];
  universe: { id: string; name: string } | null;

  entry: LibraryEntry | null;

  rated: boolean;
};

export function Hero({
  title,
  meta,
  by,
  tagline,
  comingOn,
  average,
  ratingCount,
  followed,
  universe,
  entry,
  rated,
}: Props) {
  const isShow = title.type === "tv";
  const behind = title.backdropUrl ?? title.posterUrl;

  return (
    <header
      className={cn("hero night", tonedClass(title), !title.backdropUrl && "hero--plain")}
      style={toneStyle(title)}
    >
      <div className="hero__bg">
        {behind && (
          // biome-ignore lint/performance/noImgElement: provider CDNs already serve sized images, so Next's optimizer would only add cost.
          <img
            src={imageAt(behind, title.backdropUrl ? "large" : "small")}
            alt=""
            fetchPriority="high"
          />
        )}
      </div>
      <div className={cn("hero__in", isShow && "hero__in--solo")}>
        {!isShow && (
          <Artwork title={title} size="large" link={false} priority arrives className="hero__art" />
        )}
        <div className="min-w-0">
          <div className="hero__meta">
            <Medium type={title.type} />
            {meta.map((item) => (
              <Fragment key={item}>
                <span className="sep" />
                {item}
              </Fragment>
            ))}
          </div>
          <h1 className={cn("d1", title.title.length > 26 && "long")}>{title.title}</h1>
          {by ? (
            <p className="hero__by">by {by}</p>
          ) : (
            tagline && <p className="hero__tag">{tagline}</p>
          )}
          <div className="hero__actions">
            <StatusControl
              mediaId={title.mediaId}
              type={title.type}
              title={title.title}
              entry={entry && { status: entry.status, visibility: entry.visibility }}
              rated={rated}
            />
            <RecommendButton mediaId={title.mediaId} title={title.title} />
          </div>
          {entry && <ProgressLine entry={entry} />}
          <Stats
            type={title.type}
            comingOn={comingOn}
            average={average}
            ratingCount={ratingCount}
            followed={followed}
            universe={universe}
          />
        </div>
      </div>
    </header>
  );
}

type StatsProps = Pick<Props, "comingOn" | "average" | "ratingCount" | "followed" | "universe"> & {
  type: MediaType;
};

function Stats({ type, comingOn, average, ratingCount, followed, universe }: StatsProps) {
  if (!comingOn && average === null && followed.length === 0 && !universe) return null;
  return (
    <div className="hero__stats">
      {comingOn ? (
        <>
          <div className="stat">
            <span className="label">{RELEASE_LABELS[type]}</span>
            <b>{shortDate(comingOn)}</b>
          </div>
          <div className="stat">
            <span className="label">Countdown</span>
            <b>{pluralize(daysBetween(usToday(), comingOn), "day")}</b>
          </div>
        </>
      ) : (
        average !== null && (
          <div className="stat">
            <span className="label">Everyone</span>
            <b>
              <Meter value={(average / 40) * 100} />
              {(average / 4).toFixed(1)}
              <span className="sr-only"> out of 10, from {pluralize(ratingCount, "rating")}</span>
            </b>
          </div>
        )
      )}
      {followed.length > 0 && (
        <div className="stat">
          <span className="label">Following</span>
          <b>
            <span className="avs">
              {followed.slice(0, 4).map(({ username, name, picture }) => (
                <Avatar
                  key={username}
                  username={username}
                  name={name}
                  picture={picture}
                  size={26}
                  linked
                />
              ))}
            </span>
            <span className="sr-only">{pluralize(followed.length, "rating")}</span>
          </b>
        </div>
      )}
      {universe && (
        <Link className="stat" href={universePath(universe.id)}>
          <span className="label">Youniverse</span>
          <b>
            <Icon name="orbit" size="lg" />
            {universe.name}
          </b>
        </Link>
      )}
    </div>
  );
}
