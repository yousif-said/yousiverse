import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchField } from "@/components/find/search-field";
import {
  CreatorCount,
  CreatorResults,
  NothingFound,
  ResultCount,
  ResultsPlaceholder,
  TitleResults,
  UniverseResults,
} from "@/components/find/search-results";
import { type LinkChoice, LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import {
  isMediaType,
  MEDIA,
  MEDIA_TYPES,
  type MediaType,
  type SearchView,
  searchPath,
  userSearchPath,
} from "@/lib/media";
import { requireSession } from "@/lib/session";

const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 100);

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const query = queryOf((await searchParams).q);
  return { title: query ? `“${query}”` : "Search" };
}

/**
 * What is being searched for: titles, the creators who make them, or users. The three are
 * never mixed; users are searched on their own page.
 */
function KindChoice({ query, creators }: { query: string; creators: boolean }) {
  const choices: LinkChoice[] = [
    { href: searchPath(query), label: "Titles", current: !creators },
    {
      href: searchPath(query, "creators"),
      label: (
        <>
          Creators
          <Suspense key={query}>
            <CreatorCount query={query} />
          </Suspense>
        </>
      ),
      current: creators,
    },
    { href: userSearchPath(query), label: "Users", current: false },
  ];
  return <LinkSegmented label="Search for" choices={choices} />;
}

/** The media types as tabs, each with how many titles match once its source has answered. */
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
  const { q, type } = await searchParams;
  const query = queryOf(q);
  const selected: SearchView | undefined =
    type === "creators" || isMediaType(type) ? type : undefined;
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
          <KindChoice query={query} creators={creatorsOnly} />
          {creatorsOnly ? (
            <Suspense key={`creators-${query}`}>
              <CreatorResults query={query} />
            </Suspense>
          ) : (
            <>
              <TypeTabs query={query} selected={medium} />
              {!medium && (
                <Suspense key={`universes-${query}`}>
                  <UniverseResults query={query} />
                </Suspense>
              )}
              {/* Each medium comes from a different source, so each section shows up as soon as
                  its own source answers instead of waiting for the slowest one. */}
              {sections.map((section) => (
                <Suspense
                  key={`${section}-${query}`}
                  fallback={<ResultsPlaceholder type={section} />}
                >
                  <TitleResults query={query} type={section} preview={!medium} />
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
        </div>
      )}
    </div>
  );
}
