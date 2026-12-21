import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { KindChoice } from "@/components/find/kind-choice";
import { SearchField } from "@/components/find/search-field";
import {
  CreatorResults,
  isSearchSort,
  NothingFound,
  ResultCount,
  ResultsPlaceholder,
  TitleResults,
  TopMatch,
  UniverseResults,
} from "@/components/find/search-results";
import { type LinkChoice, LinkTabs } from "@/components/ui/link-tabs";
import {
  isMediaType,
  MEDIA,
  MEDIA_TYPES,
  type MediaType,
  type SearchView,
  searchPath,
} from "@/lib/media";
import { requireSession } from "@/lib/session";

const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 100);

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const query = queryOf((await searchParams).q);
  return { title: query ? `“${query}”` : "Search" };
}

function TypeTabs({ query, selected }: { query: string; selected: MediaType | undefined }) {
  const counted = (label: string, types: MediaType[]) => (
    <>
      {label}
      <Suspense key={query}>
        <ResultCount query={query} types={types} />
      </Suspense>
    </>
  );
  const choices: LinkChoice[] = [
    { href: searchPath(query), label: counted("Everything", MEDIA_TYPES), current: !selected },
    ...MEDIA_TYPES.map((type) => ({
      href: searchPath(query, type),
      label: counted(MEDIA[type].label, [type]),
      current: type === selected,
      icon: MEDIA[type].icon,
      iconClassName: `c-${type}`,
    })),
  ];
  return <LinkTabs label="Filter titles by type" choices={choices} className="mt-3.5" />;
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q, type, sort: rawSort, view: rawView, hide } = await searchParams;
  const query = queryOf(q);
  const selected: SearchView | undefined =
    type === "creators" || isMediaType(type) ? type : undefined;
  const sort = isSearchSort(rawSort) ? rawSort : "relevance";
  const view = rawView === "list" ? "list" : "grid";
  const unseen = hide === "library";
  await requireSession(searchPath(query, selected));
  const creatorsOnly = selected === "creators";
  const medium = creatorsOnly ? undefined : selected;
  const sections = medium ? [medium] : MEDIA_TYPES;

  return (
    <div className="page">
      <header className="ph ph--search">
        <div className="ph__text">
          <h1 className="sr-only">Search</h1>
          <SearchField initialQuery={query} type={selected} />
        </div>
      </header>

      {query ? (
        <>
          <KindChoice query={query} current={creatorsOnly ? "creators" : "titles"} />
          {creatorsOnly ? (
            <Suspense key={`creators-${query}`}>
              <CreatorResults query={query} />
            </Suspense>
          ) : (
            <>
              <TypeTabs query={query} selected={medium} />
              {!medium && (
                <Suspense key={`top-${query}`}>
                  <TopMatch query={query} />
                </Suspense>
              )}
              {!medium && (
                <Suspense key={`universes-${query}`}>
                  <UniverseResults query={query} />
                </Suspense>
              )}

              {sections.map((section) => (
                <Suspense
                  key={`${section}-${query}-${sort}-${view}-${unseen}`}
                  fallback={<ResultsPlaceholder type={section} preview={!medium} />}
                >
                  <TitleResults
                    query={query}
                    type={section}
                    preview={!medium}
                    sort={medium ? sort : "relevance"}
                    view={medium ? view : "grid"}
                    unseen={medium ? unseen : false}
                  />
                </Suspense>
              ))}
              {!medium && (
                <Suspense key={`nothing-${query}`}>
                  <NothingFound query={query} />
                </Suspense>
              )}
            </>
          )}
        </>
      ) : (
        <div className="empty">
          <p>Search movies, shows, games, books, and creators</p>
          <div className="search-empty-links">
            <Link className="btn btn--soft btn--sm" href="/discover">
              Discover
            </Link>
            <Link className="btn btn--soft btn--sm" href="/recommendations">
              For you
            </Link>
            <Link className="btn btn--soft btn--sm" href="/youniverses">
              Youniverses
            </Link>
            <Link className="btn btn--soft btn--sm" href="/people">
              People
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
