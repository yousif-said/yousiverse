import { Medium } from "@/components/media/medium";
import { Shelf, TitleCard } from "@/components/media/title-card";
import { SectionHead } from "@/components/ui/section-head";
import { type ComingUpEntry, episodeLabel, weekdayDate } from "@/lib/home";

function EntryCard({ entry }: { entry: ComingUpEntry }) {
  const meta =
    entry.kind === "episode" ? (
      <span>{episodeLabel(entry.seasonNumber, entry.episodeNumber)}</span>
    ) : (
      <>
        <Medium type={entry.title.type} label={false} />
        <span>{entry.title.type === "movie" ? "In theaters" : "Release day"}</span>
      </>
    );
  const when = <span className="mono">{weekdayDate(entry.date)}</span>;
  return <TitleCard title={entry.title} meta={meta} why={when} />;
}

export function ComingUp({ entries }: { entries: ComingUpEntry[]; today: string }) {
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
          <EntryCard key={entry.title.mediaId} entry={entry} />
        ))}
      </Shelf>
    </section>
  );
}
