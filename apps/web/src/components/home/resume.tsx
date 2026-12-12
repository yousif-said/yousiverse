import { imageAt } from "@yousiverse/integrations/images";
import { cn } from "cn";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Artwork } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { Shelf, TitleCard } from "@/components/media/title-card";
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

/** The title Home leads with: its artwork, how far through it the person is, and what is next. */
function LeadTitle({ lead, today }: { lead: Lead; today: string }) {
  const titleHref = mediaPath(lead.type, lead.providerId);
  // A wide picture fills the card. A book or a game with only its cover would be cropped to a
  // sliver of it, so the cover stands whole at the side over its own blurred light instead.
  const wide = lead.backdropUrl ?? null;
  const cover = wide ? null : lead.posterUrl;
  const line = lead.progress && progressLine(lead.progress, today);
  const next = lead.progress?.kind === "episodes" ? lead.progress.next : null;
  // Only an episode that is out can be watched; one still to air is named with its date instead.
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
        <img src={imageAt(wide, "large")} alt="" fetchPriority="high" />
      )}
      {cover && (
        // biome-ignore lint/performance/noImgElement: as above.
        <img className="resume__blur" src={imageAt(cover, "small")} alt="" />
      )}
      <div className="resume__body">
        <span className="label">Pick up where you left off</span>
        <h2 className="d2">
          {/* Its click area covers the whole card; the episode's buttons sit above it. */}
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
        {line && line.percent !== null && (
          <div className="bar" style={{ "--v": line.percent } as CSSProperties}>
            <i />
          </div>
        )}
        {episodeOut && (
          <LeadActions
            episodeId={episodeOut.id}
            episodeNumber={episodeOut.episodeNumber}
            episodeHref={`${titleHref}/seasons/${episodeOut.seasonNumber}/episodes/${episodeOut.episodeNumber}`}
          />
        )}
      </div>
      {cover && (
        <Artwork title={lead} link={false} size="large" priority className="resume__cover" />
      )}
    </div>
  );
}

/** Home's lead: the title to pick back up, then a shelf of whatever else is under way. */
export function Resume({ inProgress, today }: { inProgress: InProgress; today: string }) {
  const { lead, others, total } = inProgress;
  if (!lead) return null;

  return (
    <>
      <section className="resume" aria-label="Pick up where you left off">
        <LeadTitle lead={lead} today={today} />
      </section>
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

/** A card's second line on that shelf: the medium, then how far through it the person is. */
function Where({ entry, today }: { entry: Entry; today: string }) {
  const line = entry.progress && progressLine(entry.progress, today);
  return (
    <>
      <Medium type={entry.type} label={false} />
      <span>{line?.text ?? statusLabel("in_progress", entry.type)}</span>
    </>
  );
}
