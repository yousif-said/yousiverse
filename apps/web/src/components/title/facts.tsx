import { Fragment } from "react";
import { Icon } from "@/components/ui/icon";
import type { MediaType } from "@/lib/media";
import { ExpandableText } from "./expandable-text";

export type Fact = { label: string; value: string | number | null | undefined };

const SOURCES: Record<MediaType, string> = {
  movie: "TMDB",
  tv: "TMDB",
  game: "IGDB",
  book: "Open Library",
};

type ExternalLink = { label: string; href: string };

function referenceLinks(
  type: MediaType,
  title: string,
  providerId: string,
  releaseYear: number | null,
): ExternalLink[] {
  const query = encodeURIComponent(
    `${title}${releaseYear ? ` ${releaseYear}` : ""} ${type === "tv" ? "TV series" : type === "movie" ? "film" : type === "game" ? "video game" : "book"}`,
  );
  const links: ExternalLink[] = [
    { label: "Wikipedia", href: `https://en.wikipedia.org/wiki/Special:Search?search=${query}` },
  ];
  if (type === "movie") {
    links.push({ label: "TMDB", href: `https://www.themoviedb.org/movie/${providerId}` });
  } else if (type === "tv") {
    links.push({ label: "TMDB", href: `https://www.themoviedb.org/tv/${providerId}` });
  } else if (type === "game") {
    links.push({
      label: "IGDB",
      href: `https://www.igdb.com/search?utf8=%E2%9C%93&q=${encodeURIComponent(title)}`,
    });
  } else if (type === "book") {
    links.push({ label: "Open Library", href: `https://openlibrary.org/works/${providerId}` });
  }
  return links;
}

type Props = {
  type: MediaType;
  facts: Fact[];
  overview?: string | null;
  title?: string;
  providerId?: string;
  releaseYear?: number | null;
};

export function Facts({ type, facts, overview, title, providerId, releaseYear = null }: Props) {
  const known = facts.filter((fact) => fact.value);
  const refs = title && providerId ? referenceLinks(type, title, providerId, releaseYear) : [];

  return (
    <div className="panel">
      {overview && <ExpandableText text={overview} />}
      {known.length > 0 && (
        <dl className={overview ? "facts facts--after" : "facts"}>
          {known.map(({ label, value }) => (
            <Fragment key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      {refs.length > 0 && (
        <div className="facts__refs">
          <span className="label">Read more</span>
          <div className="facts__ref-links">
            {refs.map((ref) => (
              <a
                key={ref.label}
                className="btn btn--soft btn--sm"
                href={ref.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {ref.label}
                <Icon name="ext" size="sm" />
              </a>
            ))}
          </div>
        </div>
      )}
      <p className="facts__source">Source: {SOURCES[type]}</p>
    </div>
  );
}
