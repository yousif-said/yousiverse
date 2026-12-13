import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Medium } from "@/components/media/medium";
import { Shelf, TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { WantFound } from "@/components/media/want-found";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkSegmented, LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { shortDate } from "@/lib/days";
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

function discoverPath(type?: MediaType, genre?: string, shelf?: Kind, unseen?: boolean): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genre) params.set("genre", genre);
  if (shelf) params.set("shelf", shelf);
  if (unseen) params.set("hide", "library");
  return params.size > 0 ? `/discover?${params}` : "/discover";
}

type ShelfProps = {
  kind: Kind;
  title: string;
  type?: MediaType;
  genre?: string;
  unseen?: boolean;
  expanded?: boolean;
};

async function DiscoverShelf({ kind, title, type, genre, unseen, expanded }: ShelfProps) {
  const { titles: allTitles, incomplete } = await getQueryClient().fetchQuery(
    trpc.discover.shelf.queryOptions({ kind, type, genre }),
  );
  const titles = unseen ? allTitles.filter((found) => !found.status) : allTitles;
  if (titles.length === 0 && !incomplete) {
    if (!expanded) return null;
    return (
      <div className="empty">
        <p>
          {unseen ? "Everything here is already in your library" : "No titles match these filters"}
        </p>
        <Link className="btn btn--soft btn--sm" href={discoverPath(type, undefined, kind)}>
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
            ? { href: discoverPath(type, genre, kind, unseen), label: "See all" }
            : undefined
        }
      />
      {incomplete && (
        <p role="status" className="note">
          <Icon name="info" size="sm" />
          <span>Some titles could not be loaded right now</span>
        </p>
      )}
      <Container>
        {titles.map((found) => (
          <div key={`${found.type}:${found.providerId}`} className="card__slot">
            <TitleCard
              title={found}
              status={found.status}
              meta={
                kind === "soon" && found.releaseDate ? (
                  <>
                    <Medium type={found.type} label={false} />
                    <span>{shortDate(found.releaseDate)}</span>
                  </>
                ) : (
                  <YearMeta title={found} />
                )
              }
            />
            {!found.status && (
              <WantFound
                type={found.type}
                providerId={found.providerId}
                title={found.title}
                compact
              />
            )}
          </div>
        ))}
      </Container>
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
  await requireSession(discoverPath(type, asked, shelf, unseen));
  const genres = await getQueryClient().fetchQuery(trpc.discover.genres.queryOptions({ type }));
  const genre = genreNamed(genres, asked) ? asked : undefined;
  const availableShelves = type === "book" ? SHELVES.filter((s) => s.kind !== "soon") : SHELVES;
  const chosenShelf = availableShelves.find((s) => s.kind === shelf)?.kind;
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
            href: discoverPath(undefined, genre, chosenShelf, unseen),
            label: "Everything",
            current: !type,
          },
          ...MEDIA_TYPES.map((option) => ({
            href: discoverPath(option, genre, chosenShelf, unseen),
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
                href: discoverPath(type, genre, undefined, unseen),
                label: "All",
                current: !chosenShelf,
              },
              ...availableShelves.map(({ kind, title }) => ({
                href: discoverPath(type, genre, kind, unseen),
                label: title,
                current: kind === chosenShelf,
              })),
            ]}
          />
          <GenreFilter
            genres={genres}
            chosen={genre}
            hrefFor={(to) => discoverPath(type, to, chosenShelf, unseen)}
          />
        </div>
        <div className="toolbar__group">
          <Link
            href={discoverPath(type, genre, chosenShelf, !unseen)}
            className={unseen ? "btn btn--primary btn--sm" : "btn btn--soft btn--sm"}
            aria-pressed={unseen}
            scroll={false}
          >
            {unseen && <Icon name="check" size="sm" />}
            Hide in library
          </Link>
        </div>
      </div>
      {shownShelves.map(({ kind, title }) => (
        <Suspense
          key={`${kind}-${type}-${genre}-${unseen}-${Boolean(chosenShelf)}`}
          fallback={<ShelfPlaceholder title={title} />}
        >
          <DiscoverShelf
            kind={kind}
            title={title}
            type={type}
            genre={genre}
            unseen={unseen}
            expanded={Boolean(chosenShelf)}
          />
        </Suspense>
      ))}
    </div>
  );
}
