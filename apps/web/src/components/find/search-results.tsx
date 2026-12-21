import Link from "next/link";
import { StatusMenu } from "@/components/media/status-menu";
import { TitleCard, Wall, YearMeta } from "@/components/media/title-card";
import { WallBones } from "@/components/states/skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { UniverseTile } from "@/components/universe/universe-tile";
import { authorPath, creatorLine, personPath } from "@/lib/creators";
import { universeProgress } from "@/lib/links";
import { MEDIA, MEDIA_TYPES, type MediaType, searchPath } from "@/lib/media";
import { getMarksOfAll } from "@/lib/universes";
import { getQueryClient, trpc } from "@/trpc/server";

const PREVIEW_COUNT = 6;
const PLACEHOLDER_COUNT = 4;

const SOURCES: Record<MediaType, string> = {
  movie: "From TMDB",
  tv: "From TMDB",
  game: "From IGDB",
  book: "From Open Library",
};

export function searchTitles(query: string, type: MediaType) {
  return getQueryClient().fetchQuery(trpc.catalog.search.queryOptions({ query, types: [type] }));
}

async function searchUniverses(query: string) {
  const universes = await getQueryClient().fetchQuery(trpc.links.universes.queryOptions());
  return universes.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));
}

const headingId = (type: MediaType) => `${type}-results`;

type ResultsProps = {
  query: string;
  type: MediaType;
  preview: boolean;
};

export async function TitleResults({ query, type, preview }: ResultsProps) {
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

  const shown = preview ? results.slice(0, PREVIEW_COUNT) : results;
  const more =
    shown.length < results.length
      ? { href: searchPath(query, type), label: `See all ${results.length} ${plural}` }
      : undefined;
  return (
    <section className="section--tight" aria-labelledby={headingId(type)}>
      <SectionHead id={headingId(type)} title={label} sub={SOURCES[type]} more={more} />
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
    </section>
  );
}

export function ResultsPlaceholder({ type }: { type: MediaType }) {
  return (
    <section className="section--tight" aria-labelledby={headingId(type)}>
      <SectionHead id={headingId(type)} title={MEDIA[type].label} sub={SOURCES[type]} />
      <div role="status" aria-label={`Searching ${MEDIA[type].plural}`}>
        <WallBones count={PLACEHOLDER_COUNT} type={type} />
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
      <p>{universes.length > 0 ? `No titles match “${query}”.` : `Nothing matches “${query}”`}</p>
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
                size={40}
              />
              <span className="min-w-0">
                <span className="row__title">{person.name}</span>
                <span className="row__sub block">{creatorLine(person)}</span>
              </span>
            </Link>
          </li>
        ))}
        {authors.map((author) => (
          <li key={`author:${author.name}`}>
            <Link className="row" href={authorPath(author.key ?? author.name)}>
              <Avatar username={author.name} name={author.name} title={author.name} size={40} />
              <span className="min-w-0">
                <span className="row__title">{author.name}</span>
                <span className="row__sub block">Author</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
