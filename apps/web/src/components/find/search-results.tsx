import Link from "next/link";
import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { TitleRow } from "@/components/media/title-row";
import { ShelfBones, WallBones } from "@/components/states/skeleton";
import { Avatar } from "@/components/ui/avatar";
import { FilterToggle } from "@/components/ui/filter-toggle";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented } from "@/components/ui/link-tabs";
import { SectionHead } from "@/components/ui/section-head";
import { ShowMore } from "@/components/ui/show-more";
import { SortMenu } from "@/components/ui/sort-menu";
import { authorPath, creatorLine, personPath } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { MEDIA, MEDIA_TYPES, type MediaType, type SearchView, searchPath } from "@/lib/media";
import { topMatches } from "@/lib/top-matches";
import { getQueryClient, trpc } from "@/trpc/server";
import { Spotlight } from "./spotlight";

const MAX_PAGES = 5;
const PREVIEW_COUNT = 10;
const PLACEHOLDER_COUNT = 6;

export const SEARCH_SORTS = ["relevance", "newest", "oldest", "title"] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];
const SEARCH_SORT_LABELS: Record<SearchSort, string> = {
  relevance: "Best match",
  newest: "Newest",
  oldest: "Oldest",
  title: "A to Z",
};
export const isSearchSort = (value: unknown): value is SearchSort =>
  SEARCH_SORTS.includes(value as SearchSort);

export function searchViewPath(
  query: string,
  type?: SearchView,
  opts?: { sort?: SearchSort; view?: "grid" | "list"; unseen?: boolean; page?: number },
): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (type) params.set("type", type);
  if (opts?.sort && opts.sort !== "relevance") params.set("sort", opts.sort);
  if (opts?.view && opts.view !== "grid") params.set("view", opts.view);
  if (opts?.unseen) params.set("hide", "library");
  if (opts?.page && opts.page > 1) params.set("page", String(opts.page));
  return params.size > 0 ? `/search?${params}` : "/search";
}

/** How many of the provider's pages to show: "Show more" adds one, and the address says how many. */
export function searchPageOf(value: unknown): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 ? Math.min(page, MAX_PAGES) : 1;
}

function searchTitles(query: string, type: MediaType, page = 1) {
  return getQueryClient().fetchQuery(
    trpc.catalog.search.queryOptions({
      query,
      types: [type],
      page: page > 1 ? page : undefined,
    }),
  );
}

async function searchPages(query: string, type: MediaType, pages: number) {
  const found = await Promise.all(
    Array.from({ length: pages }, (_, index) => searchTitles(query, type, index + 1)),
  );
  const [first] = found;
  const last = found.at(-1);
  const once = new Map(
    found.flatMap(({ results }) => results).map((result) => [result.providerId, result]),
  );
  return {
    results: [...once.values()],
    found,
    unavailable: first === undefined || first.unavailable.length > 0,
    incomplete: found.slice(1).some(({ unavailable }) => unavailable.length > 0),
    last,
  };
}

const headingId = (type: MediaType) => `${type}-results`;

export async function BestMatch({ query }: { query: string }) {
  const found = await Promise.all(MEDIA_TYPES.map((type) => searchTitles(query, type)));
  const best = topMatches(found.flatMap((bucket) => bucket.results));
  return <Spotlight label={best.length > 1 ? "Best matches" : "Best match"} titles={best} />;
}

function MoreMissing() {
  return (
    <p role="status" className="note">
      <Icon name="info" size="sm" />
      <span>Some results couldn't load. Reload the page to try again.</span>
    </p>
  );
}

const countOf = (count: number, more: boolean) => (more ? undefined : pluralize(count, "result"));

type ResultsProps = {
  query: string;
  type: MediaType;
  preview: boolean;
  sort?: SearchSort;
  view?: "grid" | "list";
  unseen?: boolean;
  page?: number;
};

export async function TitleResults({
  query,
  type,
  preview,
  sort = "relevance",
  view = "grid",
  unseen = false,
  page = 1,
}: ResultsProps) {
  const { results, unavailable, incomplete, last } = await searchPages(query, type, page);
  const more = last?.more === true && last.results.length > 0;
  const { label, plural } = MEDIA[type];

  if (unavailable) {
    return (
      <section className="section--tight" aria-labelledby={headingId(type)}>
        <SectionHead id={headingId(type)} title={label} />
        <p role="alert" className="note">
          <Icon name="info" size="sm" />
          <span>{label} couldn't be searched. Try again.</span>
        </p>
      </section>
    );
  }
  if (results.length === 0) {
    if (preview) return null;
    return (
      <div className="empty section--tight">
        <p>
          No {plural} match “{query}”
        </p>
        <Link className="btn btn--soft btn--sm" href={searchPath(query)}>
          Search everything
        </Link>
      </div>
    );
  }

  if (preview) {
    const shown = results.slice(0, PREVIEW_COUNT);
    const all =
      more || shown.length < results.length
        ? { href: searchPath(query, type), label: "See all" }
        : undefined;
    return (
      <section className="section--tight panel search-group" aria-labelledby={headingId(type)}>
        <SectionHead
          id={headingId(type)}
          title={label}
          sub={countOf(results.length, more)}
          more={all}
        />
        <Shelf>
          {shown.map((result) => (
            <TitleCard
              key={result.providerId}
              title={result}
              status={result.status}
              meta={
                <>
                  <YearMeta title={result} />
                  {result.authors?.[0] && <span>{result.authors[0]}</span>}
                  <span className="card__acts">
                    <StatusMenu
                      type={result.type}
                      providerId={result.providerId}
                      title={result.title}
                      releaseDate={result.releaseDate}
                      releaseYear={result.releaseYear}
                      status={result.status}
                    />
                  </span>
                </>
              }
            />
          ))}
        </Shelf>
      </section>
    );
  }

  const filtered = unseen ? results.filter((result) => !result.status) : results;
  const shown = [...filtered].sort((a, b) => {
    if (sort === "newest") {
      return (b.releaseYear ?? 0) - (a.releaseYear ?? 0) || a.title.localeCompare(b.title);
    }
    if (sort === "oldest") {
      return (a.releaseYear ?? 9999) - (b.releaseYear ?? 9999) || a.title.localeCompare(b.title);
    }
    if (sort === "title") {
      return a.title.localeCompare(b.title);
    }
    return 0;
  });

  return (
    <section className="section--tight" aria-labelledby={headingId(type)}>
      <SectionHead id={headingId(type)} title={label} sub={countOf(shown.length, more)} />
      <div className="toolbar toolbar--first">
        <div className="toolbar__group">
          <FilterToggle
            href={searchViewPath(query, type, { sort, view, unseen: !unseen, page })}
            active={unseen}
            label="Not in my library"
          />
        </div>
        <div className="toolbar__group">
          <SortMenu
            chosen={sort}
            choices={SEARCH_SORTS.map((option) => ({
              value: option,
              label: SEARCH_SORT_LABELS[option],
              href: searchViewPath(query, type, { sort: option, view, unseen, page }),
            }))}
          />
          <LinkSegmented
            small
            label="View"
            choices={[
              {
                href: searchViewPath(query, type, { sort, view: "grid", unseen, page }),
                label: "Grid",
                icon: "grid",
                current: view === "grid",
              },
              {
                href: searchViewPath(query, type, { sort, view: "list", unseen, page }),
                label: "List",
                icon: "list",
                current: view === "list",
              },
            ]}
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="empty section--tight">
          <p>All results are already in your library</p>
          <Link
            className="btn btn--soft btn--sm"
            href={searchViewPath(query, type, { sort, view, unseen: false, page })}
          >
            Show all
          </Link>
        </div>
      ) : view === "grid" ? (
        <Wall>
          {shown.map((result) => (
            <TitleCard
              key={result.providerId}
              title={result}
              status={result.status}
              meta={
                <>
                  <YearMeta title={result} />
                  {result.authors?.[0] && <span>{result.authors[0]}</span>}
                  <span className="card__acts">
                    <StatusMenu
                      type={result.type}
                      providerId={result.providerId}
                      title={result.title}
                      releaseDate={result.releaseDate}
                      releaseYear={result.releaseYear}
                      status={result.status}
                    />
                  </span>
                </>
              }
            />
          ))}
        </Wall>
      ) : (
        <ul className="rows works">
          {shown.map((result) => (
            <li key={result.providerId}>
              <TitleRow
                title={result}
                sub={
                  <>
                    <Medium type={result.type} />
                    <span className="mono">{result.releaseYear ?? "TBA"}</span>
                    {result.authors?.[0] && <span>{result.authors[0]}</span>}
                    {result.genres?.slice(0, 2).map((genre) => (
                      <span key={genre} className="chip">
                        {genre}
                      </span>
                    ))}
                  </>
                }
                end={
                  <StatusMenu
                    type={result.type}
                    providerId={result.providerId}
                    title={result.title}
                    releaseDate={result.releaseDate}
                    releaseYear={result.releaseYear}
                    status={result.status}
                    variant="button"
                  />
                }
              />
            </li>
          ))}
        </ul>
      )}
      {incomplete && <MoreMissing />}
      {more && (
        <ShowMore href={searchViewPath(query, type, { sort, view, unseen, page: page + 1 })} />
      )}
    </section>
  );
}

export function ResultsPlaceholder({
  type,
  preview = true,
}: {
  type: MediaType;
  preview?: boolean;
}) {
  return (
    <section
      className={preview ? "section--tight panel search-group" : "section--tight"}
      aria-labelledby={headingId(type)}
    >
      <SectionHead id={headingId(type)} title={MEDIA[type].label} />
      <div role="status" aria-label={`Searching ${MEDIA[type].plural}`}>
        {preview ? <ShelfBones count={6} /> : <WallBones count={PLACEHOLDER_COUNT} type={type} />}
      </div>
    </section>
  );
}

export async function NothingFound({ query }: { query: string }) {
  const found = await Promise.all(MEDIA_TYPES.map((type) => searchTitles(query, type)));
  if (found.some(({ results, unavailable }) => results.length > 0 || unavailable.length > 0)) {
    return null;
  }
  return (
    <div className="empty section--tight">
      <p>No titles match “{query}”</p>
    </div>
  );
}

const CREATOR_SOURCES = ["movie", "book"] as const;

export async function searchCreators(query: string, pages = 1) {
  const [screen, page] = await Promise.all(
    CREATOR_SOURCES.map((type) => searchPages(query, type, pages)),
  );
  const people = (screen?.found ?? []).flatMap(({ creators }) => creators.people);
  const authors = (page?.found ?? []).flatMap(({ creators }) => creators.authors);
  return {
    people: [...new Map(people.map((person) => [person.id, person])).values()],
    authors: [...new Map(authors.map((author) => [author.key ?? author.name, author])).values()],
    incomplete: [screen, page].some((answer) => answer?.unavailable || answer?.incomplete),
    more: [screen?.last, page?.last].some(
      (last) => last?.more && last.creators.people.length + last.creators.authors.length > 0,
    ),
  };
}

export async function CreatorResults({ query, page = 1 }: { query: string; page?: number }) {
  const { people, authors, incomplete, more } = await searchCreators(query, page);
  if (people.length === 0 && authors.length === 0) {
    return (
      <div className="empty section--tight">
        <p>
          {incomplete
            ? "Creators couldn't be searched. Try again."
            : `No creators match “${query}”`}
        </p>
        <Link className="btn btn--soft btn--sm" href={searchPath(query)}>
          Search titles
        </Link>
      </div>
    );
  }

  return (
    <section className="section--tight" aria-labelledby="creators-results">
      <SectionHead id="creators-results" title="Creators" />
      <ul className="creators">
        {people.map((person) => (
          <li key={`person:${person.id}`}>
            <Link className="row" href={personPath(person.id)}>
              <Avatar
                username={person.name}
                name={person.name}
                picture={person.photoUrl}
                title={person.name}
                size={40}
              />
              <span className="min-w-0">
                <span className="row__title block">{person.name}</span>
                <span className="row__sub block">{creatorLine(person)}</span>
              </span>
              <Icon name="arrow-r" size="sm" className="search-creator__go" />
            </Link>
          </li>
        ))}
        {authors.map((author) => (
          <li key={`author:${author.name}`}>
            <Link className="row" href={authorPath(author.key ?? author.name)}>
              <Avatar username={author.name} name={author.name} title={author.name} size={40} />
              <span className="min-w-0">
                <span className="row__title block">{author.name}</span>
                <span className="row__sub block">Author</span>
              </span>
              <Icon name="arrow-r" size="sm" className="search-creator__go" />
            </Link>
          </li>
        ))}
      </ul>
      {incomplete && <MoreMissing />}
      {more && <ShowMore href={searchViewPath(query, "creators", { page: page + 1 })} />}
    </section>
  );
}
