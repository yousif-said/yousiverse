import { Medium } from "@/components/media/medium";
import { Score } from "@/components/media/score";
import { Shelf, TitleCard, Wall } from "@/components/media/title-card";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { type LibraryStatus, SHELF_ORDER, STATUS_ICONS, STATUS_LABELS } from "@/lib/library";
import { LIMITED_TO, type LibraryListEntry, progressLine } from "@/lib/library-view";
import { EntryMenu } from "./entry-menu";

type Props = {
  /** The entries to show, already filtered and in order. */
  entries: LibraryListEntry[];
  /** Set when only one status is shown, so there is nothing to group by. */
  status?: LibraryStatus;
  today: string;
  /** How many titles each status holds, which can be more than the entries given. */
  totals: Record<LibraryStatus, number>;
  /** For each status, the page that shows it in full. */
  seeAll: Record<LibraryStatus, string>;
};

/**
 * A card's second line: the medium, the person's own rating, then how far through they are (or
 * the year), a mark when not everyone can see the entry, and the menu that moves or removes it.
 */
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
      <EntryMenu entry={entry} />
    </>
  );
}

function cards(entries: LibraryListEntry[], today: string) {
  return entries.map((entry) => (
    <TitleCard key={entry.mediaId} title={entry} meta={<EntryMeta entry={entry} today={today} />} />
  ));
}

/**
 * The library as shelves: one row per status that scrolls sideways, what is under way first and
 * largest. Filtered to a single status it is one wall with no heading, because the filter already
 * says which.
 */
export function LibraryShelves({ entries, status, today, totals, seeAll }: Props) {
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
          more={{
            href: seeAll[group],
            label: (
              <>
                See all {totals[group].toLocaleString("en-US")}
                <span className="sr-only"> {STATUS_LABELS[group]}</span>
              </>
            ),
          }}
        />
        <Shelf>{cards(onShelf, today)}</Shelf>
      </section>
    );
  });
}
