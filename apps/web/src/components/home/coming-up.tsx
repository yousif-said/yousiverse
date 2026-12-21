import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard } from "@/components/media/title-card";
import { SectionHead } from "@/components/ui/section-head";
import { isUnreleased } from "@/lib/days";
import { type ComingUpEntry, episodeLabel, weekdayDate } from "@/lib/home";
import type { LibraryStatus } from "@/lib/library";
import { getMarks } from "@/lib/marks";

function EntryCard({
  entry,
  today,
  status,
  rating,
}: {
  entry: ComingUpEntry;
  today: string;
  status?: LibraryStatus;
  rating: number | null;
}) {
  const meta = (
    <>
      {entry.kind === "episode" ? (
        <span>{episodeLabel(entry.seasonNumber, entry.episodeNumber)}</span>
      ) : (
        <>
          <Medium type={entry.title.type} label={false} />
          <span>{entry.title.type === "movie" ? "In theaters" : "Release day"}</span>
        </>
      )}
      <span className="card__acts">
        <StatusMenu
          mediaId={entry.title.mediaId}
          type={entry.title.type}
          title={entry.title.title}
          status={status}
          rating={rating}
          unreleased={entry.kind !== "episode" && isUnreleased(entry.date, today)}
        />
      </span>
    </>
  );
  const when = <span className="mono">{weekdayDate(entry.date)}</span>;
  return <TitleCard title={entry.title} meta={meta} why={when} />;
}

export async function ComingUp({ entries, today }: { entries: ComingUpEntry[]; today: string }) {
  const marks = await getMarks(entries.map((entry) => entry.title.mediaId));
  return (
    <section className="section" aria-labelledby="soon-h">
      <SectionHead
        id="soon-h"
        title="Coming up for you"
        sub="From your library, in the next 90 days"
        more={{ href: "/calendar", label: "Calendar" }}
      />
      <Shelf>
        {entries.map((entry) => (
          <EntryCard
            key={entry.title.mediaId}
            entry={entry}
            today={today}
            status={marks.status.get(entry.title.mediaId)}
            rating={marks.rating.get(entry.title.mediaId) ?? null}
          />
        ))}
      </Shelf>
    </section>
  );
}
