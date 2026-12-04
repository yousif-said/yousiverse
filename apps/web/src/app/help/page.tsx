import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { HelpTour } from "@/components/tour/tour";
import { PageHeader } from "@/components/ui/page-header";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Help",
  description: "A short tour of Yousiverse, one step at a time.",
};

/**
 * Help is the tour, shown here one step at a time. Open to everyone, like the privacy page, so it
 * is static: nothing here asks the API, a provider, or anything about a person, beyond whether the
 * visitor is signed in.
 */
export default async function HelpPage() {
  const signedIn = (await getSession()) !== null;
  return (
    <div className="page">
      {!signedIn && (
        <Link className="brand brand--bare mb-6" href="/">
          <Logo />
          <span>Yousiverse</span>
        </Link>
      )}
      <PageHeader
        title="How Yousiverse works"
        lede="Your movies, shows, games, and books in one library, with ratings, friends, and where to watch."
      />
      <HelpTour signedIn={signedIn} />
    </div>
  );
}
