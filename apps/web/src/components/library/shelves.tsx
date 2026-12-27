import { Medium } from "@/components/media/medium";
import { Score } from "@/components/media/score";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, Wall } from "@/components/media/title-card";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { type LibraryStatus, SHELF_ORDER, STATUS_ICONS, STATUS_LABELS } from "@/lib/library";
import { LIMITED_TO, type LibraryListEntry, progressLine } from "@/lib/library-view";

type Props = {
  entries: LibraryListEntry[];
  status?: LibraryStatus;
  today: string;
  more: LibraryStatus[];
  allHref: (status: LibraryStatus) => string;
};

function EntryMeta({ entry, today }: { entry: LibraryListEntry; today: string }) {
  const detail = entry.progress ? progressLine(entry.progress, today).text : entry.releaseYear;
  const limitedTo = entry.visibility === "public" ? null : LIMITED_TO[entry.visibility];
  return (
    <>
      <Medium type={entry.type} label={false} />
      <Score value={entry.rating} />
      {detail !== null && <span>{detail}</span>}
      {limitedTo && (
        <span title={limitedTo.label}>
          <Icon name={limitedTo.icon} size="sm" />
          <span className="sr-only">{limitedTo.label}</span>
        </span>
      )}
      <span className="card__acts">
        <StatusMenu
          mediaId={entry.mediaId}
          type={entry.type}
          title={entry.title}
          releaseDate={entry.releaseDate}
          releaseYear={entry.releaseYear}
          status={entry.status}
        />
      </span>
    </>
  );
}

function cards(entries: LibraryListEntry[], today: string) {
  return entries.map((entry) => (
    <TitleCard key={entry.mediaId} title={entry} meta={<EntryMeta entry={entry} today={today} />} />
  ));
}

export function LibraryShelves({ entries, status, today, more, allHref }: Props) {
  if (status) return <Wall>{cards(entries, today)}</Wall>;

  return SHELF_ORDER.map((group) => {
    const onShelf = entries.filter((entry) => entry.status === group);
    if (onShelf.length === 0) return null;
    return (
      <section
        key={group}
        className="lgroup"
        data-status={group}
        aria-labelledby={`shelf-${group}`}
      >
        <SectionHead
          id={`shelf-${group}`}
          title={
            <span className="lgroup__name">
              <Icon name={STATUS_ICONS[group]} />
              {STATUS_LABELS[group]}
            </span>
          }
          more={more.includes(group) ? { href: allHref(group), label: "See all" } : undefined}
        />
        <Shelf>{cards(onShelf, today)}</Shelf>
      </section>
    );
  });
}
