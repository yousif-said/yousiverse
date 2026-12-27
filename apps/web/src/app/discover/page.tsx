import { type Era, inEra, isEra } from "@yousiverse/api/words";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Spotlight } from "@/components/find/spotlight";
import { Medium } from "@/components/media/medium";
import { StatusMenu } from "@/components/media/status-menu";
import { Shelf, TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { EraFilter } from "@/components/ui/era-filter";
import { FilterToggle } from "@/components/ui/filter-toggle";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { daysBetween, shortDate, usToday } from "@/lib/days";
import { eraHrefs } from "@/lib/eras";
import { isMediaType, MEDIA, MEDIA_TYPES, type MediaType } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Discover" };

const SHELVES = [
  { kind: "trending", title: "Trending" },
  { kind: "new", title: "New" },
  { kind: "soon", title: "Coming soon" },
  { kind: "acclaimed", title: "Acclaimed" },
] as const;
type Kind = (typeof SHELVES)[number]["kind"];

const isShelfKind = (value: unknown): value is Kind =>
  SHELVES.some((shelf) => shelf.kind === value);

type Filters = {
  type?: MediaType;
  genre?: string;
  shelf?: Kind;
  unseen?: boolean;
  era?: Era;
  page?: number;
};

const MAX_PAGES = 5;

function discoverPath({ type, genre, shelf, unseen, era, page = 1 }: Filters): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genre) params.set("genre", genre);
  if (shelf) params.set("shelf", shelf);
  if (unseen) params.set("hide", "library");
  if (era) params.set("era", era);
  if (shelf && page > 1) params.set("page", String(page));
  return params.size > 0 ? `/discover?${params}` : "/discover";
}

type FeaturedProps = Pick<Filters, "type" | "genre" | "unseen" | "era">;

const FEATURED = 5;

/** The shelves Featured draws on, in the order it takes from them. Trending comes last: it is the row right below. */
const FEATURED_FROM = ["acclaimed", "new", "soon", "trending"] as const;

async function Featured({ type, genre, unseen, era }: FeaturedProps) {
  const queryClient = getQueryClient();
  const kinds = FEATURED_FROM.filter((kind) => !(kind === "soon" && type === "book"));
  const shelves = await Promise.all(
    kinds.map(async (kind) => {
      const { titles } = await queryClient.fetchQuery(
        // The same request the shelf below makes, so one answer serves both.
        trpc.discover.shelf.queryOptions({ kind, type, genre, page: 1 }),
      );
      return titles.filter((found) => !(unseen && found.status) && inEra(found.releaseYear, era));
    }),
  );
  // A different turn of each shelf every day, and never the same title twice.
  const turn = daysBetween("2026-01-01", usToday());
  const longest = Math.max(0, ...shelves.map((shelf) => shelf.length));
  const featured = new Map<string, (typeof shelves)[number][number]>();
  for (let step = 0; step < longest && featured.size < FEATURED; step++) {
    for (const shelf of shelves) {
      const found = shelf[(turn + step) % Math.max(1, shelf.length)];
      if (found && featured.size < FEATURED)
        featured.set(`${found.type}:${found.providerId}`, found);
    }
  }
  return <Spotlight label="Featured today" titles={[...featured.values()]} />;
}

type ShelfProps = {
  kind: Kind;
  title: string;
  type?: MediaType;
  genre?: string;
  unseen?: boolean;
  era?: Era;
  expanded?: boolean;
  page?: number;
};

async function DiscoverShelf({
  kind,
  title,
  type,
  genre,
  unseen,
  era,
  expanded,
  page = 1,
}: ShelfProps) {
  const {
    titles: allTitles,
    incomplete,
    more,
  } = await getQueryClient().fetchQuery(
    trpc.discover.shelf.queryOptions({ kind, type, genre, page }),
  );
  const pageHref = (to: number) =>
    discoverPath({ type, genre, shelf: kind, unseen, era, page: to });
  const titles = allTitles.filter(
    (found) => !(unseen && found.status) && inEra(found.releaseYear, era),
  );
  if (titles.length === 0 && !incomplete && !expanded) return null;
  if (titles.length === 0 && !incomplete && page === 1 && !more) {
    return (
      <div className="empty">
        <p>
          {unseen && !era
            ? "Everything here is already in your library"
            : "No titles match these filters"}
        </p>
        <Link className="btn btn--soft btn--sm" href={discoverPath({ type, shelf: kind })}>
          Clear filters
        </Link>
      </div>
    );
  }
  const headingId = `discover-${kind}`;
  const Container = expanded ? Wall : Shelf;

  return (
    <section className="section" aria-labelledby={headingId}>
      <SectionHead
        id={headingId}
        title={title}
        sub={expanded ? `${titles.length}` : undefined}
        more={
          !expanded && titles.length > 6
            ? { href: discoverPath({ type, genre, shelf: kind, unseen, era }), label: "See all" }
            : undefined
        }
      />
      {incomplete && (
        <p role="status" className="note">
          <Icon name="info" size="sm" />
          <span>Some titles couldn't load</span>
        </p>
      )}
      {titles.length === 0 && !incomplete && (
        <p className="hint">
          {unseen || era ? "No titles on this page match these filters" : "No more titles"}
        </p>
      )}
      <Container>
        {titles.map((found) => (
          <TitleCard
            key={`${found.type}:${found.providerId}`}
            title={found}
            status={found.status}
            meta={
              <>
                {kind === "soon" && found.releaseDate ? (
                  <>
                    <Medium type={found.type} label={false} />
                    <span>{shortDate(found.releaseDate)}</span>
                  </>
                ) : (
                  <YearMeta title={found} />
                )}
                <span className="card__acts">
                  <StatusMenu
                    type={found.type}
                    providerId={found.providerId}
                    title={found.title}
                    releaseDate={found.releaseDate}
                    releaseYear={found.releaseYear}
                    status={found.status}
                  />
                </span>
              </>
            }
          />
        ))}
      </Container>
      {expanded && (page > 1 || more) && (
        <nav className="pager" aria-label={`${title}, more pages`}>
          {page > 1 && (
            <Link className="btn btn--soft btn--sm" href={pageHref(page - 1)} rel="prev">
              <Icon name="chev-l" size="sm" />
              Previous
            </Link>
          )}
          <span className="mono">Page {page}</span>
          {more && (
            <Link className="btn btn--soft btn--sm" href={pageHref(page + 1)} rel="next">
              Next
              <Icon name="chev-r" size="sm" />
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}

function ShelfPlaceholder({ title }: { title: string }) {
  return (
    <section className="section" role="status" aria-label={`Loading ${title}`}>
      <HeadBones />
      <ShelfBones count={6} />
    </section>
  );
}

export default async function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  const params = await searchParams;
  const type = isMediaType(params.type) ? params.type : undefined;
  const asked = typeof params.genre === "string" ? params.genre : undefined;
  const shelf = isShelfKind(params.shelf) ? params.shelf : undefined;
  const unseen = params.hide === "library";
  const era = isEra(params.era) ? params.era : undefined;
  const asksPage = Number(params.page);
  const page = Number.isInteger(asksPage) && asksPage > 1 ? Math.min(asksPage, MAX_PAGES) : 1;
  await requireSession(discoverPath({ type, genre: asked, shelf, unseen, era, page }));
  const genres = await getQueryClient().fetchQuery(trpc.discover.genres.queryOptions({ type }));
  const genre = genreNamed(genres, asked) ? asked : undefined;
  const availableShelves = type === "book" ? SHELVES.filter((s) => s.kind !== "soon") : SHELVES;
  const chosenShelf = availableShelves.find((s) => s.kind === shelf)?.kind;
  const chosen = { type, genre, shelf: chosenShelf, unseen, era };
  const shownShelves = chosenShelf
    ? availableShelves.filter((s) => s.kind === chosenShelf)
    : availableShelves;

  return (
    <div className="page">
      <PageHeader title="Discover" />
      <LinkTabs
        label="Medium"
        choices={[
          {
            href: discoverPath({ ...chosen, type: undefined }),
            label: "Everything",
            current: !type,
          },
          ...MEDIA_TYPES.map((option) => ({
            href: discoverPath({ ...chosen, type: option }),
            label: MEDIA[option].label,
            current: option === type,
            icon: MEDIA[option].icon,
            iconClassName: `c-${option}`,
          })),
        ]}
      />
      <div className="toolbar">
        <div className="toolbar__group max-w-full min-w-0">
          <LinkSegmented
            small
            label="Shelf"
            choices={[
              {
                href: discoverPath({ ...chosen, shelf: undefined }),
                label: "All",
                current: !chosenShelf,
              },
              ...availableShelves.map(({ kind, title }) => ({
                href: discoverPath({ ...chosen, shelf: kind }),
                label: title,
                current: kind === chosenShelf,
              })),
            ]}
          />
          <GenreFilter
            genres={genres}
            chosen={genre}
            hrefFor={(to) => discoverPath({ ...chosen, genre: to })}
          />
          <EraFilter chosen={era} hrefs={eraHrefs((to) => discoverPath({ ...chosen, era: to }))} />
        </div>
        <div className="toolbar__group">
          <FilterToggle
            href={discoverPath({ ...chosen, unseen: !unseen })}
            active={unseen}
            label="Not in my library"
          />
        </div>
      </div>
      {!chosenShelf && (
        <Suspense key={`${type}-${genre}-${unseen}-${era}`} fallback={null}>
          <Featured type={type} genre={genre} unseen={unseen} era={era} />
        </Suspense>
      )}
      {shownShelves.map(({ kind, title }) => (
        <Suspense
          key={`${kind}-${type}-${genre}-${unseen}-${era}-${Boolean(chosenShelf)}-${page}`}
          fallback={<ShelfPlaceholder title={title} />}
        >
          <DiscoverShelf
            kind={kind}
            title={title}
            type={type}
            genre={genre}
            unseen={unseen}
            era={era}
            expanded={Boolean(chosenShelf)}
            page={chosenShelf ? page : 1}
          />
        </Suspense>
      ))}
    </div>
  );
}
