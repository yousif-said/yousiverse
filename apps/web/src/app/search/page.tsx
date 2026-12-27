import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchBox } from "@/components/find/search-box";
import {
  BestMatch,
  CreatorResults,
  isSearchSort,
  NothingFound,
  ResultsPlaceholder,
  searchPageOf,
  TitleResults,
} from "@/components/find/search-results";
import { isMediaType, isSearchView, MEDIA_TYPES } from "@/lib/media";
import { returnTo } from "@/lib/return-to";
import { requireSession } from "@/lib/session";

const queryOf = (q: string | string[] | undefined) =>
  (typeof q === "string" ? q : "").trim().slice(0, 100);

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const query = queryOf((await searchParams).q);
  return { title: query ? `“${query}”` : "Search" };
}

const KEPT = ["q", "type", "sort", "view", "hide", "page"] as const;

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const asked = await searchParams;
  await requireSession(returnTo("/search", asked, KEPT));
  const query = queryOf(asked.q);
  const kind = isSearchView(asked.type) ? asked.type : query ? "titles" : undefined;
  const medium = isMediaType(kind) ? kind : undefined;
  const sort = medium && isSearchSort(asked.sort) ? asked.sort : "relevance";
  const view = medium && asked.view === "list" ? "list" : "grid";
  const unseen = medium !== undefined && asked.hide === "library";
  const page = medium || kind === "creators" ? searchPageOf(asked.page) : 1;

  return (
    <div className="page">
      <header className="ph ph--search">
        <div className="ph__text">
          <h1 id="search-for" className={query ? "sr-only" : "d2"}>
            {query ? "Search" : "What are you searching for?"}
          </h1>
          <SearchBox initialQuery={query} kind={kind} />
        </div>
      </header>

      {!query && (
        <p className="hint">
          Nothing in mind? Try{" "}
          <Link className="link" href="/discover">
            Discover
          </Link>{" "}
          or{" "}
          <Link className="link" href="/recommendations">
            For you
          </Link>
          .
        </p>
      )}
      {query && kind === "creators" && (
        <Suspense key={`creators-${query}`}>
          <CreatorResults query={query} page={page} />
        </Suspense>
      )}
      {query && kind === "titles" && (
        <Suspense key={`best-${query}`}>
          <BestMatch query={query} />
        </Suspense>
      )}
      {query &&
        kind !== "creators" &&
        (medium ? [medium] : MEDIA_TYPES).map((section) => (
          <Suspense
            key={`${section}-${query}-${sort}-${view}-${unseen}`}
            fallback={<ResultsPlaceholder type={section} preview={!medium} />}
          >
            <TitleResults
              query={query}
              type={section}
              preview={!medium}
              sort={sort}
              view={view}
              unseen={unseen}
              page={page}
            />
          </Suspense>
        ))}
      {query && kind === "titles" && (
        <Suspense key={`nothing-${query}`}>
          <NothingFound query={query} />
        </Suspense>
      )}
    </div>
  );
}
