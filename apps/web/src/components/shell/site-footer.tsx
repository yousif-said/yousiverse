import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="foot">
      <p>
        Data and images from TMDB, IGDB, and Open Library. <Link href="/credits">Credits</Link> ·{" "}
        <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> ·{" "}
        <Link href="/help">Help</Link>
      </p>
    </footer>
  );
}
