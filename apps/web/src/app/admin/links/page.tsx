import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinkForm } from "@/components/review/link-form";
import { RemoveLinkButton } from "@/components/review/remove-link-button";
import { byTitle, type Side, sideLabel } from "@/components/review/sides";
import { SuggestionFinder } from "@/components/review/suggestion-finder";
import { SuggestionGroup } from "@/components/review/suggestion-group";
import { LinkTabs } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { LINK_PHRASES } from "@/lib/links";
import { mediaPath } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Youniverse links" };

const VIEWS = ["waiting", "add", "verified"] as const;
type View = (typeof VIEWS)[number];
const isView = (value: unknown): value is View => VIEWS.includes(value as View);

function TitleLink({ side }: { side: Side }) {
  return (
    <Link className="who" href={mediaPath(side.type, side.providerId)}>
      {sideLabel(side)}
    </Link>
  );
}

async function Waiting() {
  const { pending, pendingCount, uncheckedTitles } = await getQueryClient().fetchQuery(
    trpc.links.suggestions.queryOptions(),
  );
  return (
    <>
      {pending.length === 0 && (
        <div className="empty">
          <p>No suggestions waiting</p>
        </div>
      )}
      {byTitle(pending).map(({ key, suggestions }) => (
        <SuggestionGroup key={key} suggestions={suggestions} />
      ))}
      {pendingCount > pending.length && (
        <p className="hint mt-4">
          Showing the first {pending.length}. More appear as you review these.
        </p>
      )}
      <section className="section" aria-labelledby="find-h">
        <SectionHead
          id="find-h"
          title="Find suggestions"
          sub="Looks up titles on Wikidata, which can contain errors"
        />
        <SuggestionFinder uncheckedTitles={uncheckedTitles} />
      </section>
    </>
  );
}

async function Verified() {
  const verified = await getQueryClient().fetchQuery(trpc.links.verified.queryOptions());
  return (
    <section aria-labelledby="verified-h">
      <SectionHead
        id="verified-h"
        title="Recently verified"
        sub="Removing a link takes it off both titles' pages"
      />
      {verified.length > 0 ? (
        <ul>
          {verified.map((link) => {
            const phrase = LINK_PHRASES[link.kind];
            return (
              <li key={link.id} className="kv">
                <div className="min-w-0">
                  <TitleLink side={link.from} /> {phrase} <TitleLink side={link.to} />
                </div>
                <RemoveLinkButton
                  linkId={link.id}
                  summary={`${sideLabel(link.from)} ${phrase} ${sideLabel(link.to)}`}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="empty">
          <p>No verified links yet</p>
        </div>
      )}
    </section>
  );
}

export default async function YouniverseLinksPage({ searchParams }: PageProps<"/admin/links">) {
  const asked = (await searchParams).view;
  const view = isView(asked) ? asked : "waiting";
  await requireSession("/admin/links");
  const queryClient = getQueryClient();
  if (!(await queryClient.fetchQuery(trpc.links.canReview.queryOptions()))) notFound();
  const { pendingCount } = await queryClient.fetchQuery(trpc.links.suggestions.queryOptions());

  return (
    <div className="page page--narrow">
      <Crumb href="/admin">Moderation</Crumb>
      <PageHeader
        title="Youniverse links"
        lede="A suggestion stays hidden until a reviewer approves it. A rejected one is not raised again."
      />
      <LinkTabs
        label="Youniverse links"
        choices={[
          {
            href: "/admin/links",
            label: "Waiting",
            current: view === "waiting",
            count: pendingCount,
          },
          { href: "/admin/links?view=add", label: "Link two titles", current: view === "add" },
          { href: "/admin/links?view=verified", label: "Verified", current: view === "verified" },
        ]}
      />
      <div className="section--tight">
        {view === "waiting" && <Waiting />}
        {view === "verified" && <Verified />}
        {view === "add" && (
          <section aria-labelledby="by-hand-h">
            <SectionHead
              id="by-hand-h"
              title="Link two titles yourself"
              sub="Open each title's page and copy its URL from the browser"
            />
            <LinkForm />
          </section>
        )}
      </div>
    </div>
  );
}
