import Link from "next/link";
import { Artwork } from "@/components/media/artwork";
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
import { SortMenu } from "@/components/ui/sort-menu";
import { UniverseTile } from "@/components/universe/universe-tile";
import { authorPath, creatorLine, personPath } from "@/lib/creators";
import { pluralize } from "@/lib/format";
import { universeProgress } from "@/lib/links";
import { MEDIA, MEDIA_TYPES, type MediaType, mediaPath, searchPath } from "@/lib/media";
import { getMarksOfAll } from "@/lib/universes";
import { getQueryClient, trpc } from "@/trpc/server";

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
  type?: MediaType,
  opts?: { sort?: SearchSort; view?: "grid" | "list"; unseen?: boolean },
): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (type) params.set("type", type);
  if (opts?.sort && opts.sort !== "relevance") params.set("sort", opts.sort);
  if (opts?.view && opts.view !== "grid") params.set("view", opts.view);
  if (opts?.unseen) params.set("hide", "library");
  return params.size > 0 ? `/search?${params}` : "/search";
}

function normalizeTitle(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

export function searchTitles(query: string, type: MediaType) {
  return getQueryClient().fetchQuery(trpc.catalog.search.queryOptions({ query, types: [type] }));
}

async function searchUniverses(query: string) {
  const universes = await getQueryClient().fetchQuery(trpc.links.universes.queryOptions());
  return universes.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));
}

const headingId = (type: MediaType) => `${type}-results`;

export async function TopMatch({ query }: { query: string }) {
  const found = await Promise.all(MEDIA_TYPES.map((type) => searchTitles(query, type)));
  const candidates = found.flatMap((bucket) => bucket.results);
  if (candidates.length === 0) return null;

  const target = normalizeTitle(query);
  const scored = candidates
    .map((item) => {
      const normalized = normalizeTitle(item.title);
      const exact = normalized === target ? 1 : 0;
      const prefix = normalized.startsWith(target) ? 1 : 0;
      const hasArt = item.posterUrl || item.backdropUrl ? 1 : 0;
      const pop = item.popularity ?? 0;
      return { item, exact, prefix, hasArt, pop };
    })
    .sort(
      (a, b) => b.exact - a.exact || b.prefix - a.prefix || b.hasArt - a.hasArt || b.pop - a.pop,
    );
  const best = scored[0]?.item;
  if (!best) return null;

  return (
    <section className="search-top" aria-label="Top match">
      <div className="search-top__art">
        <Artwork title={best} size="medium" />
      </div>
      <div className="min-w-0 search-top__body">
        <div className="search-top__eyebrow">
          <span className="chip chip--line">Top match</span>
          <Medium type={best.type} />
          {best.releaseYear && <span className="mono">{best.releaseYear}</span>}
          {best.authors?.[0] && <span>{best.authors[0]}</span>}
        </div>
        <Link
          className="search-top__title d3"
          href={mediaPath(best.type, best.providerId)}
          prefetch={false}
        >
          {best.title}
        </Link>
        {best.genres && best.genres.length > 0 && (
          <div className="search-top__genres">
            {best.genres.slice(0, 3).map((genre) => (
              <span key={genre} className="chip">
                {genre}
              </span>
            ))}
          </div>
        )}
        <div className="search-top__acts">
          <Link
            className="btn btn--primary btn--sm"
            href={mediaPath(best.type, best.providerId)}
            prefetch={false}
          >
            View title
            <Icon name="arrow-r" size="sm" />
          </Link>
          <StatusMenu
            type={best.type}
            providerId={best.providerId}
            title={best.title}
            status={best.status}
            variant="button"
          />
        </div>
      </div>
    </section>
  );
}

type ResultsProps = {
  query: string;
  type: MediaType;
  preview: boolean;
  sort?: SearchSort;
  view?: "grid" | "list";
  unseen?: boolean;
};

export async function TitleResults({
  query,
  type,
  preview,
  sort = "relevance",
  view = "grid",
  unseen = false,
}: ResultsProps) {
  const { results, unavailable } = await searchTitles(query, type);
  const { label, plural } = MEDIA[type];

  if (unavailable.length > 0) {
    return (
      <section className="section--tight" aria-labelledby={headingId(type)}>
        <SectionHead id={headingId(type)} title={label} />
        <p role="alert" className="note">
          <Icon name="info" size="sm" />
          <span>{label} search is unavailable right now. Try again in a minute.</span>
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
    const more =
      shown.length < results.length
        ? { href: searchPath(query, type), label: `See all ${results.length} ${plural}` }
        : undefined;
    return (
      <section className="section--tight panel search-group" aria-labelledby={headingId(type)}>
        <SectionHead
          id={headingId(type)}
          title={label}
          sub={pluralize(results.length, "result")}
          more={more}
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
      <SectionHead id={headingId(type)} title={label} sub={pluralize(shown.length, "result")} />
      <div className="toolbar toolbar--first">
        <div className="toolbar__group">
          <FilterToggle
            href={searchViewPath(query, type, { sort, view, unseen: !unseen })}
            active={unseen}
            label="New to me"
          />
        </div>
        <div className="toolbar__group">
          <SortMenu
            label="Sort results"
            chosen={sort}
            choices={SEARCH_SORTS.map((option) => ({
              value: option,
              label: SEARCH_SORT_LABELS[option],
              href: searchViewPath(query, type, { sort: option, view, unseen }),
            }))}
          />
          <LinkSegmented
            small
            label="View"
            choices={[
              {
                href: searchViewPath(query, type, { sort, view: "grid", unseen }),
                label: "Grid",
                icon: "grid",
                current: view === "grid",
              },
              {
                href: searchViewPath(query, type, { sort, view: "list", unseen }),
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
          <p>Everything here is already in your library</p>
          <Link
            className="btn btn--soft btn--sm"
            href={searchViewPath(query, type, { sort, view, unseen: false })}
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
                    status={result.status}
                    variant="button"
                  />
                }
              />
            </li>
          ))}
        </ul>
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

export async function ResultCount({ query, types }: { query: string; types: MediaType[] }) {
  const found = await Promise.all(types.map((type) => searchTitles(query, type)));
  if (found.some(({ unavailable }) => unavailable.length > 0)) return null;
  const total = found.reduce((sum, { results }) => sum + results.length, 0);
  return (
    <>
      <span className="sr-only">, </span>
      <span className="n">{total.toLocaleString("en-US")}</span>
    </>
  );
}

export async function NothingFound({ query }: { query: string }) {
  const [universes, ...found] = await Promise.all([
    searchUniverses(query),
    ...MEDIA_TYPES.map((type) => searchTitles(query, type)),
  ]);
  if (found.some(({ results, unavailable }) => results.length > 0 || unavailable.length > 0)) {
    return null;
  }
  return (
    <div className="empty section--tight">
      <p>{universes.length > 0 ? `No titles match “${query}”` : `Nothing matches “${query}”`}</p>
    </div>
  );
}

export async function UniverseResults({ query }: { query: string }) {
  const universes = await searchUniverses(query);
  if (universes.length === 0) return null;

  const { status } = await getMarksOfAll(
    universes.flatMap(({ titles }) => titles.map((title) => title.mediaId)),
  );
  return (
    <section className="section--tight" aria-labelledby="universe-results">
      <SectionHead id="universe-results" title="Youniverses" />
      <div className="tiles">
        {universes.map((universe) => (
          <UniverseTile
            key={universe.id}
            universe={universe}
            finished={universeProgress(universe.titles, status).finished}
          />
        ))}
      </div>
    </section>
  );
}

export async function searchCreators(query: string) {
  const [screen, page] = await Promise.all([
    searchTitles(query, "movie"),
    searchTitles(query, "book"),
  ]);
  return { people: screen.creators.people, authors: page.creators.authors };
}

export async function CreatorCount({ query }: { query: string }) {
  const { people, authors } = await searchCreators(query);
  return (
    <>
      <span className="sr-only">, </span>
      <span className="n">{people.length + authors.length}</span>
    </>
  );
}

export async function CreatorResults({ query }: { query: string }) {
  const { people, authors } = await searchCreators(query);
  if (people.length === 0 && authors.length === 0) {
    return (
      <div className="empty section--tight">
        <p>No creators match “{query}”</p>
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
                size={48}
              />
              <span className="min-w-0">
                <span className="row__title">{person.name}</span>
                <span className="row__sub block">{creatorLine(person)}</span>
              </span>
              <Icon name="arrow-r" size="sm" className="search-creator__go" />
            </Link>
          </li>
        ))}
        {authors.map((author) => (
          <li key={`author:${author.name}`}>
            <Link className="row" href={authorPath(author.key ?? author.name)}>
              <Avatar username={author.name} name={author.name} title={author.name} size={48} />
              <span className="min-w-0">
                <span className="row__title">{author.name}</span>
                <span className="row__sub block">Author</span>
              </span>
              <Icon name="arrow-r" size="sm" className="search-creator__go" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
