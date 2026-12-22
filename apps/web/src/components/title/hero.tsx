import { imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import Link from "next/link";
import { Fragment } from "react";
import { Artwork } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Icon } from "@/components/ui/icon";
import { daysBetween, shortDate, usToday } from "@/lib/days";
import { pluralize } from "@/lib/format";
import type { LibraryEntry } from "@/lib/library";
import type { MediaType } from "@/lib/media";
import { type TitleArt, tonedClass, toneStyle } from "@/lib/titles";
import { universePath } from "@/lib/universes";
import { CollectActions } from "./collect-panel";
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
  universe: { id: string; name: string } | null;
  entry: LibraryEntry | null;
  rated: boolean;
};

export function Hero({ title, meta, by, tagline, comingOn, universe, entry, rated }: Props) {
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
              unreleased={comingOn !== null}
            >
              <CollectActions title={title} />
            </StatusControl>
          </div>
          <Stats type={title.type} comingOn={comingOn} universe={universe} />
        </div>
      </div>
    </header>
  );
}

type StatsProps = Pick<Props, "comingOn" | "universe"> & {
  type: MediaType;
};

function Stats({ type, comingOn, universe }: StatsProps) {
  if (!comingOn && !universe) return null;
  return (
    <div className="hero__stats">
      {comingOn && (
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
