import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyLibrary, NothingMatches } from "@/components/library/empty";
import { LibraryFilters } from "@/components/library/library-filters";
import { LibraryShelves } from "@/components/library/shelves";
import { LibrarySkeleton } from "@/components/states/page-skeletons";
import { genreNamed } from "@/components/ui/genre-filter";
import { PageHeader } from "@/components/ui/page-header";
import { ShowMore } from "@/components/ui/show-more";
import { usToday } from "@/lib/days";
import { LIBRARY_STATUSES } from "@/lib/library";
import {
  filtersFrom,
  type LibraryChoices,
  libraryViewPath,
  SHELF_LENGTH,
  SHOW_STEP,
  shownFrom,
} from "@/lib/library-view";
import { MEDIA_TYPES } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const params = await searchParams;
  const choices = filtersFrom(params);
  const show = choices.status ? shownFrom(params.show) : undefined;
  await requireSession(libraryViewPath({ ...choices, show }));
  return (
    <Suspense fallback={<LibrarySkeleton />}>
      <Library choices={choices} show={show} />
    </Suspense>
  );
}

type Props = { choices: ReturnType<typeof filtersFrom>; show: number | undefined };

async function Library({ choices, show }: Props) {
  const { type, sort, status, era } = choices;
  const queryClient = getQueryClient();
  const perStatus = status ? (show ?? SHOW_STEP) : SHELF_LENGTH;
  const fetchList = (genre?: string) =>
    queryClient.fetchQuery(
      trpc.library.list.queryOptions({ type, status, sort, perStatus, genre, era }),
    );
  const genresPromise = queryClient.fetchQuery(trpc.library.genres.queryOptions({ type }));
  const listPromise = choices.genre
    ? genresPromise.then((found) =>
        fetchList(genreNamed(found, choices.genre) ? choices.genre : undefined),
      )
    : fetchList();
  const [genres, { entries, counts, more }] = await Promise.all([genresPromise, listPromise]);
  const genre = genreNamed(genres, choices.genre) ? choices.genre : undefined;

  const countWhere = (matches: (row: (typeof counts)[number]) => boolean) =>
    counts.filter(matches).reduce((sum, row) => sum + row.count, 0);
  const pathWith = (change: LibraryChoices) => libraryViewPath({ ...choices, genre, ...change });

  if (counts.length === 0 && !genre && !era) {
    return (
      <div className="page">
        <PageHeader title="Library" />
        <EmptyLibrary />
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader title="Library" />
      <LibraryFilters
        chosen={{ ...choices, genre }}
        hrefFor={pathWith}
        types={MEDIA_TYPES.map((each) => ({
          type: each,
          count: countWhere((row) => row.type === each),
        }))}
        statuses={LIBRARY_STATUSES.map((each) => ({
          status: each,
          count: countWhere((row) => row.status === each && (!type || row.type === type)),
        }))}
        genres={genres}
        ratingLabel="Your rating"
      />

      {entries.length === 0 ? (
        <NothingMatches everythingHref={libraryViewPath({ sort })} />
      ) : (
        <>
          <LibraryShelves
            entries={entries}
            status={status}
            today={usToday()}
            more={more}
            allHref={(of) => pathWith({ status: of })}
          />
          {status && more.includes(status) && (
            <ShowMore href={pathWith({ show: perStatus + SHOW_STEP })} />
          )}
        </>
      )}
    </div>
  );
}
