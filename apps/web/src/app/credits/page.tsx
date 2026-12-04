import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { PageHeader } from "@/components/ui/page-header";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Credits",
  description: "Where Yousiverse's information about movies, shows, games, and books comes from.",
};

/** TMDB leads the page with its own logo and notice; these follow it. */
const SOURCES = [
  { name: "IGDB", href: "https://www.igdb.com", logo: "/credits/igdb.svg" },
  { name: "Open Library", href: "https://openlibrary.org", logo: "/credits/openlibrary.png" },
  { name: "Watchmode", href: "https://www.watchmode.com", logo: "/credits/watchmode.png" },
  { name: "IsThereAnyDeal", href: "https://isthereanydeal.com", logo: "/credits/itad.svg" },
  { name: "Wikidata", href: "https://www.wikidata.org", logo: "/credits/wikidata.svg" },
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
        <Link className="brand brand--bare mb-6" href="/">
          <Logo />
          <span>Yousiverse</span>
        </Link>
      )}
      <PageHeader title="Credits" />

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
              <span className="credits__mark">
                {/* biome-ignore lint/performance/noImgElement: a few KB at most; there is nothing to optimize. */}
                <img src={source.logo} alt="" width={28} height={28} />
              </span>
              {source.name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
