import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyLibrary, NothingMatches } from "@/components/library/empty";
import { PhoneFilters } from "@/components/library/phone-filters";
import { LibraryShelves } from "@/components/library/shelves";
import { LibrarySkeleton } from "@/components/states/page-skeletons";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { ShowMore } from "@/components/ui/show-more";
import { usToday } from "@/lib/days";
import { isLibraryStatus, LIBRARY_STATUSES, STATUS_LABELS } from "@/lib/library";
import {
  isLibrarySort,
  LIBRARY_SORTS,
  type LibraryChoices,
  libraryViewPath,
  SHELF_LENGTH,
  SHOW_STEP,
  SORT_LABELS,
  shownFrom,
} from "@/lib/library-view";
import { isMediaType, MEDIA, MEDIA_TYPES } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const params = await searchParams;
  const choices = {
    type: isMediaType(params.type) ? params.type : undefined,
    status: isLibraryStatus(params.status) ? params.status : undefined,
    sort: isLibrarySort(params.sort) ? params.sort : "recent",
    genre: typeof params.genre === "string" ? params.genre : undefined,
  } satisfies LibraryChoices;
  const show = choices.status ? shownFrom(params.show) : undefined;
  await requireSession(libraryViewPath({ ...choices, show }));
  return (
    <Suspense fallback={<LibrarySkeleton />}>
      <Library choices={choices} show={show} />
    </Suspense>
  );
}

type Choices = LibraryChoices & Required<Pick<LibraryChoices, "sort">>;

async function Library({ choices, show }: { choices: Choices; show: number | undefined }) {
  const { type, sort, status } = choices;
  const queryClient = getQueryClient();
  // A genre the library does not hold (an old link, a mistyped address) is no filter at all.
  const genres = await queryClient.fetchQuery(trpc.library.genres.queryOptions({ type }));
  const genre = genreNamed(genres, choices.genre) ? choices.genre : undefined;
  // One status on its own page grows by "Show more"; side by side, each status shows its first few.
  const perStatus = status ? (show ?? SHOW_STEP) : SHELF_LENGTH;
  const { entries, counts, more } = await queryClient.fetchQuery(
    trpc.library.list.queryOptions({ type, status, sort, perStatus, genre }),
  );
  /** How many titles each status holds under the chosen medium, shown or not. */
  const totals = Object.fromEntries(
    LIBRARY_STATUSES.map((each) => [
      each,
      counts
        .filter((row) => row.status === each && (!type || row.type === type))
        .reduce((sum, row) => sum + row.count, 0),
    ]),
  ) as Record<(typeof LIBRARY_STATUSES)[number], number>;

  const countOf = (ofType: (typeof MEDIA_TYPES)[number]) =>
    counts.filter((row) => row.type === ofType).reduce((sum, row) => sum + row.count, 0);
  const total = counts.reduce((sum, row) => sum + row.count, 0);
  const pathWith = (change: LibraryChoices) => libraryViewPath({ ...choices, genre, ...change });
  const seeAll = Object.fromEntries(
    LIBRARY_STATUSES.map((each) => [each, pathWith({ status: each })]),
  ) as Record<(typeof LIBRARY_STATUSES)[number], string>;

  if (total === 0 && !genre) {
    return (
      <div className="page">
        <PageHeader title="Your library" />
        <EmptyLibrary />
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        title="Your library"
        actions={
          <Link className="btn btn--soft" href="/import">
            <Icon name="import" />
            Import
          </Link>
        }
      />
      <LinkTabs
        label="Medium"
        choices={[
          {
            href: pathWith({ type: undefined }),
            label: "Everything",
            count: total,
            current: !type,
          },
          ...MEDIA_TYPES.map((option) => ({
            href: pathWith({ type: option }),
            label: MEDIA[option].label,
            count: countOf(option),
            current: option === type,
            icon: MEDIA[option].icon,
            iconClassName: `c-${option}`,
          })),
        ]}
      />
      <PhoneFilters
        chosen={[
          ...(status ? [STATUS_LABELS[status]] : []),
          ...[genreNamed(genres, genre) ?? []].flat(),
          ...(sort === "recent" ? [] : [SORT_LABELS[sort]]),
        ]}
      >
        <div className="toolbar">
          <div className="toolbar__group max-w-full min-w-0">
            <LinkSegmented
              small
              label="Status"
              choices={[
                { href: pathWith({ status: undefined }), label: "Any status", current: !status },
                ...LIBRARY_STATUSES.map((option) => ({
                  href: pathWith({ status: option }),
                  label: STATUS_LABELS[option],
                  current: option === status,
                })),
              ]}
            />
          </div>
          <GenreFilter
            genres={genres}
            chosen={genre}
            hrefFor={(to) => pathWith({ genre: to, show: undefined })}
          />
          <div className="toolbar__group max-w-full min-w-0">
            <span className="hint">Sort</span>
            <LinkSegmented
              small
              label="Sort"
              choices={LIBRARY_SORTS.map((option) => ({
                href: pathWith({ sort: option }),
                label: SORT_LABELS[option],
                current: option === sort,
              }))}
            />
          </div>
        </div>
      </PhoneFilters>

      {entries.length === 0 ? (
        <NothingMatches everythingHref={libraryViewPath({ sort })} />
      ) : (
        <>
          <LibraryShelves
            entries={entries}
            status={status}
            today={usToday()}
            totals={totals}
            seeAll={seeAll}
          />
          {status && more.includes(status) && (
            <ShowMore href={pathWith({ show: perStatus + SHOW_STEP })} />
          )}
        </>
      )}
    </div>
  );
}
