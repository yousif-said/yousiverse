import Link from "next/link";

/**
 * One quiet line at the foot of every page. Every provider's credit is on /credits, which
 * TMDB's terms allow; Watchmode and IsThereAnyDeal are also credited where their prices show.
 */
export function SiteFooter() {
  return (
    <footer className="foot">
      <p>
        Data and images from TMDB, IGDB, and Open Library. <Link href="/credits">Credits</Link> ·{" "}
        <Link href="/privacy">Privacy</Link> · <Link href="/help">Help</Link>
      </p>
    </footer>
  );
}
