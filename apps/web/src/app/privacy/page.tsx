import { contactEmail } from "@yousiverse/api";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Yousiverse keeps about you, who can see it, and how to take it with you.",
};

const UPDATED = "November 30, 2026";

/**
 * What the app keeps and who sees it, in plain words. One of the few pages open to someone who
 * is not signed in, so it carries its own way back to the front door.
 */
export default async function PrivacyPage() {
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
        title="Privacy"
        lede="What Yousiverse keeps about you, who can see it, and how to take it with you or remove it."
      />

      <section aria-labelledby="keeps-h">
        <SectionHead title="What is kept" id="keeps-h" />
        <div className="prose">
          <p>
            Your email address, your first name, your last name if you give one, and the username
            you choose. If you sign in with Google, Google tells Yousiverse your name and email
            address and nothing else.
          </p>
          <p className="mt-4">
            What you put here: your library, ratings, reviews, lists, clubs and what you write in
            them, alerts, the subscriptions you tick, who you follow, who you have blocked, and
            anything you report. When you bring your history in from another service, the titles it
            matched are added to your library.
          </p>
          <p className="mt-4">
            For each sign-in, the internet address and the browser it came from, so that a session
            can be told apart from another and sign-in requests can be limited.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="sees-h">
        <SectionHead title="Who can see it" id="sees-h" />
        <div className="prose">
          <p>
            Only people with an account can see anything in Yousiverse. Your name, your username,
            and who you follow are visible to all of them. Your email address is never shown to
            anyone.
          </p>
          <p className="mt-4">
            Each library entry, review, and list is visible to everyone with an account, to your
            friends only, or to you alone, as you choose. Someone you block sees none of it. Your
            subscriptions and alerts are only ever visible to you.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="shared-h">
        <SectionHead title="Who it is shared with" id="shared-h" />
        <div className="prose">
          <p>
            Nobody buys it, and there are no ads and no advertising trackers. Yousiverse runs on a
            few services that hold or carry the data in order to do their part: Vercel serves the
            site, Neon stores the database, Resend delivers email, and Google signs you in if you
            choose it.
          </p>
          <p className="mt-4">
            When something in the app fails, a report of the failure goes to Sentry so it can be
            fixed: what broke and on which page. The report is not tied to your account, and it
            carries none of what you typed and none of your cookies. Nothing records your screen or
            how you use the app.
          </p>
          <p className="mt-4">
            Searching sends the words you typed to the catalogs the results come from (TMDB, IGDB,
            and Open Library). They are not told who is searching. Their answers are kept for five
            minutes in Upstash, a shared cache, so the next person searching the same words gets
            them at once; nothing kept there says who searched.
          </p>
          <p className="mt-4">
            One cookie keeps you signed in. Your choice of night or day is kept in your browser.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="email-h">
        <SectionHead title="Email" id="email-h" />
        <div className="prose">
          <p>
            Yousiverse emails you a link when you ask to sign in or change your address, and when an
            alert you set comes through. Every alert email has a link that stops them, and you can
            turn them off in Settings, under Emails.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="yours-h">
        <SectionHead title="Taking it with you, or removing it" id="yours-h" />
        <div className="prose">
          <p>
            <Link className="link" href="/settings/data">
              Your data
            </Link>{" "}
            in Settings downloads everything you have put here as one file.{" "}
            <Link className="link" href="/settings/sign-in">
              Sign-in
            </Link>{" "}
            is where you delete your account. Deleting it removes your library, ratings, reviews,
            lists, and follows at once and for good; a club you run passes to its longest-standing
            member.
          </p>
          {contactEmail && (
            <p className="mt-4">
              Questions go to{" "}
              <a className="link" href={`mailto:${contactEmail}`}>
                {contactEmail}
              </a>
              .
            </p>
          )}
          <p className="mt-4 hint">Last changed {UPDATED}.</p>
        </div>
      </section>
    </div>
  );
}
