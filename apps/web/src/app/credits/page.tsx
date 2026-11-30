import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { PageHeader } from "@/components/ui/page-header";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Credits",
  description: "Where Yousiverse's information about movies, shows, games, and books comes from.",
};

const SOURCES = [
  {
    name: "TMDB",
    href: "https://www.themoviedb.org",
    what: "Movie and TV information and images: titles, seasons, episodes, cast, crew, and recommendations.",
  },
  {
    name: "IGDB",
    href: "https://www.igdb.com",
    what: "Video game information and images, and similar games.",
  },
  {
    name: "Open Library",
    href: "https://openlibrary.org",
    what: "Book information and covers, and an author's other books.",
  },
  {
    name: "Watchmode",
    href: "https://www.watchmode.com",
    what: "Where a movie or show streams, rents, and sells in the US.",
  },
  {
    name: "IsThereAnyDeal",
    href: "https://isthereanydeal.com",
    what: "PC game prices and their lowest ever.",
  },
  {
    name: "Wikidata",
    href: "https://www.wikidata.org",
    what: "Suggestions for which titles belong to the same universe, checked by a person before they appear.",
  },
] as const;

/**
 * Every data provider's credit, in the wording its terms ask for. One of the few pages open
 * to someone who is not signed in, linked from the foot of every page.
 */
export default async function CreditsPage() {
  const signedIn = (await getSession()) !== null;
  return (
    <div className="page page--narrow">
      {!signedIn && (
        <Link className="brand" href="/" style={{ padding: 0, marginBottom: 24 }}>
          <Logo />
          <span>Yousiverse</span>
        </Link>
      )}
      <PageHeader
        title="Credits"
        lede="Yousiverse is built on information that these services share. Thank you to each of them."
      />

      <div className="credit credit--lead">
        {/* TMDB's terms ask for its own logo, unaltered, beside the credit. */}
        <a href="https://www.themoviedb.org">
          {/* biome-ignore lint/performance/noImgElement: a 2 KB vector file; there is nothing to optimize. */}
          <img src="/credits/tmdb.svg" alt="The Movie Database (TMDB)" width={154} height={20} />
        </a>
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </div>

      <ul className="credits">
        {SOURCES.map((source) => (
          <li key={source.name}>
            <a className="credits__name" href={source.href}>
              {source.name}
            </a>
            <span>{source.what}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
