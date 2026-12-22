import { imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import Link from "next/link";
import { Artwork } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard } from "@/components/media/title-card";
import { Deck } from "@/components/ui/deck";
import { SectionHead } from "@/components/ui/section-head";
import { formatRuntime } from "@/lib/format";
import { episodeLabel, type HomeSummary } from "@/lib/home";
import { statusLabel } from "@/lib/library";
import { libraryViewPath, progressLine } from "@/lib/library-view";
import { mediaPath } from "@/lib/media";
import { tonedClass, toneStyle } from "@/lib/titles";
import { LeadActions } from "./lead-actions";

type InProgress = HomeSummary["inProgress"];
type Lead = NonNullable<InProgress["lead"]>;
type Entry = InProgress["others"][number];

function LeadTitle({ lead, today, first }: { lead: Lead; today: string; first: boolean }) {
  const titleHref = mediaPath(lead.type, lead.providerId);
  const wide = lead.backdropUrl ?? null;
  const cover = wide ? null : lead.posterUrl;
  const line = lead.progress && progressLine(lead.progress, today);
  const next = lead.progress?.kind === "episodes" ? lead.progress.next : null;
  const episodeOut =
    next?.airDate && next.airDate <= today && lead.nextEpisode
      ? { ...next, ...lead.nextEpisode }
      : null;

  return (
    <div
      className={cn(
        "resume__main night",
        tonedClass(lead),
        !wide && !cover && "resume__main--blank",
      )}
      style={toneStyle(lead)}
    >
      {wide && (
        // biome-ignore lint/performance/noImgElement: provider CDNs already serve sized images, so Next's optimizer would only add cost.
        <img
          src={imageAt(wide, "large")}
          alt=""
          fetchPriority={first ? "high" : undefined}
          loading={first ? undefined : "lazy"}
        />
      )}
      {cover && (
        // biome-ignore lint/performance/noImgElement: as above.
        <img
          className="resume__blur"
          src={imageAt(cover, "small")}
          alt=""
          loading={first ? undefined : "lazy"}
        />
      )}
      <div className="resume__body">
        <span className="label">Pick up where you left off</span>
        <h2 className="d2">
          <Link className="resume__link" href={titleHref}>
            {lead.title}
          </Link>
        </h2>
        {episodeOut ? (
          <p className="resume__line">
            {episodeLabel(episodeOut.seasonNumber, episodeOut.episodeNumber)} ·{" "}
            <span className="resume__name">{episodeOut.name}</span>
            {episodeOut.runtimeMinutes ? ` · ${formatRuntime(episodeOut.runtimeMinutes)}` : ""}
          </p>
        ) : (
          line && <p className="resume__line">{line.text}</p>
        )}
        {episodeOut && (
          <LeadActions
            episodeId={episodeOut.id}
            episodeNumber={episodeOut.episodeNumber}
            name={episodeOut.name}
            place={`${lead.title}, ${episodeLabel(episodeOut.seasonNumber, episodeOut.episodeNumber)}`}
            episodeHref={`${titleHref}/seasons/${episodeOut.seasonNumber}/episodes/${episodeOut.episodeNumber}`}
          />
        )}
      </div>
      {cover && (
        <Artwork
          title={lead}
          link={false}
          size="large"
          priority={first}
          className="resume__cover"
        />
      )}
    </div>
  );
}

export function Resume({ inProgress, today }: { inProgress: InProgress; today: string }) {
  const { lead, others, total } = inProgress;
  if (!lead) return null;

  return (
    <>
      <Deck className="resume" label="Pick up where you left off">
        {[lead, ...others].map((entry, index) => (
          <LeadTitle key={entry.mediaId} lead={entry} today={today} first={index === 0} />
        ))}
      </Deck>
      {others.length > 0 && (
        <section className="section" aria-labelledby="under-way-h">
          <SectionHead
            id="under-way-h"
            title="Also in progress"
            more={{
              href: libraryViewPath({ status: "in_progress" }),
              label: `See all ${total.toLocaleString("en-US")}`,
            }}
          />
          <Shelf>
            {others.map((entry) => (
              <TitleCard
                key={entry.mediaId}
                title={entry}
                meta={<Where entry={entry} today={today} />}
              />
            ))}
          </Shelf>
        </section>
      )}
    </>
  );
}

function Where({ entry, today }: { entry: Entry; today: string }) {
  const line = entry.progress && progressLine(entry.progress, today);
  return (
    <>
      <Medium type={entry.type} label={false} />
      <span>{line?.text ?? statusLabel("in_progress", entry.type)}</span>
      <span className="card__acts">
        <StatusMenu
          mediaId={entry.mediaId}
          type={entry.type}
          title={entry.title}
          releaseDate={entry.releaseDate}
          status="in_progress"
        />
      </span>
    </>
  );
}
