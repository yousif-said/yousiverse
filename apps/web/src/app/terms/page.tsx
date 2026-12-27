import { contactEmail } from "@yousiverse/api";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Terms", description: "Terms of service" };

const UPDATED = "December 27, 2026";

const USING = [
  "You must be at least 13 years old to create an account",
  "Keep your sign-in email secure and don't share your account",
  "Don't abuse, scrape, or disrupt Yousiverse or its underlying data providers",
];

const CONTENT = [
  "You keep ownership of the reviews, lists, replies, and pictures you post",
  "By posting content on Yousiverse, you grant us permission to store and display it to the audience you select",
  "You're responsible for having the right to upload any picture you submit",
];

const COMMUNITY = [
  "Don't post harassment, hate speech, spam, illegal content, or explicit material",
  "Anyone can report content or users. Moderation may remove content that violates these terms, or suspend the account behind it.",
  "You can block other users at any time to stop seeing their profile, reviews, lists, and activity",
];

const SOURCES = [
  "Metadata, artwork, streaming availability, and prices come from third-party services listed on the Credits page",
  "We don't guarantee the accuracy or continuous availability of third-party data",
  "Yousiverse is provided as is, without warranties of any kind",
];

const ENDING = [
  "You can export your data or permanently delete your account at any time in Settings",
  "We may update these terms as the service evolves. Continued use means you accept the updated terms.",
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

export default async function TermsPage() {
  const signedIn = (await getSession()) !== null;
  return (
    <div className="page page--narrow">
      {!signedIn && (
        <Link className="brand brand--bare mb-6" href="/">
          <Logo />
          <span>Yousiverse</span>
        </Link>
      )}
      <PageHeader title="Terms of Service" />

      <section aria-labelledby="using-h">
        <SectionHead title="Using Yousiverse" id="using-h" />
        <Facts facts={USING} />
      </section>

      <section className="section" aria-labelledby="content-h">
        <SectionHead title="Your content" id="content-h" />
        <Facts facts={CONTENT} />
      </section>

      <section className="section" aria-labelledby="community-h">
        <SectionHead title="Community and moderation" id="community-h" />
        <Facts facts={COMMUNITY} />
      </section>

      <section className="section" aria-labelledby="sources-h">
        <SectionHead title="Data sources" id="sources-h" />
        <Facts facts={SOURCES} />
      </section>

      <section className="section" aria-labelledby="ending-h">
        <SectionHead title="Ending your account" id="ending-h" />
        <Facts facts={ENDING} />
        <ul className="points mt-3">
          <li>
            See how your information is handled in{" "}
            <Link className="link" href="/privacy">
              Privacy
            </Link>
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
