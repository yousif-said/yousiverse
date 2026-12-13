import type { Metadata } from "next";
import { Suspense } from "react";
import { Medium } from "@/components/media/medium";
import { Shelf, TitleCard, YearMeta } from "@/components/media/title-card";
import { HeadBones, ShelfBones } from "@/components/states/skeleton";
import { GenreFilter, genreNamed } from "@/components/ui/genre-filter";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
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

function discoverPath(type?: MediaType, genre?: string): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genre) params.set("genre", genre);
  return params.size > 0 ? `/discover?${params}` : "/discover";
}

type ShelfProps = { kind: Kind; title: string; type?: MediaType; genre?: string };

/** One shelf. It takes no room when it has nothing, and says so when its source did not answer. */
async function DiscoverShelf({ kind, title, type, genre }: ShelfProps) {
  const { titles, incomplete } = await getQueryClient().fetchQuery(
    trpc.discover.shelf.queryOptions({ kind, type, genre }),
  );
  if (titles.length === 0 && !incomplete) return null;
  const headingId = `discover-${kind}`;

  return (
    <section className="section" aria-labelledby={headingId}>
      <SectionHead id={headingId} title={title} />
      {incomplete && (
        <p role="status" className="note">
          <Icon name="info" size="sm" />
          <span>Some of these could not be loaded right now. Try again in a little while.</span>
        </p>
      )}
      <Shelf>
        {titles.map((found) => (
          <TitleCard
            key={`${found.type}:${found.providerId}`}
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
        ))}
      </Shelf>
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

/**
 * What is trending, new, coming soon, and acclaimed, by medium and genre. Unlike For you it is
 * the same for everyone. Each shelf comes from a stored copy and shows up as soon as it is read.
 */
export default async function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  const params = await searchParams;
  const type = isMediaType(params.type) ? params.type : undefined;
  const asked = typeof params.genre === "string" ? params.genre : undefined;
  await requireSession(discoverPath(type, asked));
  const genres = await getQueryClient().fetchQuery(trpc.discover.genres.queryOptions({ type }));
  // A genre this medium has no shelves of (an old link, another medium's) is no filter at all.
  const genre = genreNamed(genres, asked) ? asked : undefined;

  return (
    <div className="page">
      <PageHeader title="Discover" lede="Popular now. The same for everyone." />
      <LinkTabs
        label="Medium"
        choices={[
          { href: discoverPath(undefined, genre), label: "Everything", current: !type },
          ...MEDIA_TYPES.map((option) => ({
            href: discoverPath(option, genre),
            label: MEDIA[option].label,
            current: option === type,
            icon: MEDIA[option].icon,
            iconClassName: `c-${option}`,
          })),
        ]}
      />
      <div className="toolbar toolbar--first mt-4">
        <GenreFilter genres={genres} chosen={genre} hrefFor={(to) => discoverPath(type, to)} />
      </div>
      {SHELVES.map(({ kind, title }) => (
        <Suspense key={`${kind}-${type}-${genre}`} fallback={<ShelfPlaceholder title={title} />}>
          <DiscoverShelf kind={kind} title={title} type={type} genre={genre} />
        </Suspense>
      ))}
    </div>
  );
}
