import { contactEmail } from "@yousiverse/api";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Privacy", description: "Privacy information" };

const UPDATED = "December 27, 2026";

const KEPT = [
  "Email address, first name, last name (optional), and username",
  "From Google sign-in: your name and email address only",
  "Your picture: initials, one of the app’s drawings, a poster from your library, or an upload. An upload is shrunk on your device and stored under a random name",
  "Your library, ratings, reviews and replies, likes and dislikes, lists, clubs and posts, alerts, subscriptions, follows, blocks, reports, connections you suggested between titles, titles you recommended to friends, and titles you chose not to be suggested",
  "Titles matched from an import",
  "Which sections you folded away, so they stay folded wherever you sign in",
  "For each sign-in: the internet address and browser",
  "If you enable notifications in the iPhone app: your device push token",
];

const SEEN = [
  "Only people with an account can see anything",
  "Everyone with an account: your name, username, picture, who you follow, and whether you usually keep things private or for friends",
  "A poster used as your picture names its title, even when your library is private",
  "Each library entry, review, and list: everyone, friends only, or only you, as you choose",
  "Your ratings count in the averages everyone sees, without your name. A rating of a title you keep private is left out",
  "A public club’s members, picks, and discussions: everyone, even outside the club. An invite-only club’s: its members",
  "A reply under a review: everyone who can read that review",
  "A like or dislike: only how many there are, never who gave them",
  "A title you recommend, and your note: the friend you sent it to",
  "Your rating of a club’s current pick: the club’s members who can see that title in your library",
  "Someone you block: none of it, except what you both write in a club",
  "Reviewers: anything of yours that someone reports, as it was then. A reviewer can remove it or suspend an account, which hides everything that person made until the suspension is lifted",
  "Only you: your subscriptions, alerts, and hidden titles",
  "Nobody: your email address",
];

const SHARED = [
  "Nothing is sold. No ads and no advertising trackers",
  "Vercel serves the site, Neon stores the database, Vercel Blob stores uploaded pictures, Resend delivers email, Expo and Apple deliver iPhone push notifications, and Google signs you in if you choose it",
  "Sentry receives error reports: what broke and on which page. They are not tied to your account and carry nothing you typed and no cookies",
  "Nothing records your screen or how you use the app",
  "Search words go to TMDB, IGDB, and Open Library, without saying who is searching",
  "Search results are kept for a day, without saying who searched",
  "Upstash, a shared counter, counts how many changes and searches each account makes a minute, to stop abuse",
  "Two cookies keep you signed in: one names your session, the other holds a signed copy of your name and email for five minutes",
  "Kept in your browser: night or day, and whether you have seen the tour",
];

const EMAILS = [
  "A link and a code when you ask to sign in, a link when you change your address, and a note to your old address once it has changed",
  "Alerts you set, when they come through. Stop them from any alert email, or in Settings under Alert Emails",
];

function Facts({ facts }: { facts: string[] }) {
  return (
    <ul className="points">
      {facts.map((fact) => (
        <li key={fact}>{fact}</li>
      ))}
    </ul>
  );
}

export default async function PrivacyPage() {
  const signedIn = (await getSession()) !== null;
  return (
    <div className="page page--narrow">
      {!signedIn && (
        <Link className="brand brand--bare mb-6" href="/">
          <Logo />
          <span>Yousiverse</span>
        </Link>
      )}
      <PageHeader title="Privacy" />

      <section aria-labelledby="keeps-h">
        <SectionHead title="What is kept" id="keeps-h" />
        <Facts facts={KEPT} />
      </section>

      <section className="section" aria-labelledby="sees-h">
        <SectionHead title="Who can see it" id="sees-h" />
        <Facts facts={SEEN} />
      </section>

      <section className="section" aria-labelledby="shared-h">
        <SectionHead title="Who it is shared with" id="shared-h" />
        <Facts facts={SHARED} />
      </section>

      <section className="section" aria-labelledby="email-h">
        <SectionHead title="Email" id="email-h" />
        <Facts facts={EMAILS} />
      </section>

      <section className="section" aria-labelledby="yours-h">
        <SectionHead title="Export or delete" id="yours-h" />
        <ul className="points">
          <li>
            Export all your data anytime from{" "}
            <Link className="link" href="/settings/data">
              Settings → Your data
            </Link>
          </li>
          <li>
            Delete your account:{" "}
            <Link className="link" href="/settings/sign-in">
              Settings, Sign-in
            </Link>
          </li>
          <li>
            Deleting your account permanently removes your library, ratings, reviews, lists,
            follows, and uploaded picture
          </li>
          <li>Any club you run transfers to its oldest member</li>
          <li>
            Uploaded pictures and club banners are also deleted when replaced or removed by
            moderation, and a banner when its club is deleted
          </li>
          {contactEmail && (
            <li>
              Questions:{" "}
              <a className="link" href={`mailto:${contactEmail}`}>
                {contactEmail}
              </a>
            </li>
          )}
        </ul>
        <p className="mt-4 hint">Last changed {UPDATED}</p>
      </section>
    </div>
  );
}
