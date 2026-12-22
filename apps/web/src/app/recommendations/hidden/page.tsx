import type { Metadata } from "next";
import Link from "next/link";
import { RestoreSeed } from "@/components/find/restore-seed";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { RestoreSuggestion } from "@/components/suggest/hide-suggestion";
import { LinkTabs } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { mediaPath } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Hidden recommendations" };

const ROWS = "/recommendations/hidden?tab=rows";

export default async function HiddenPage({ searchParams }: PageProps<"/recommendations/hidden">) {
  const ofRows = (await searchParams).tab === "rows";
  await requireSession(ofRows ? ROWS : "/recommendations/hidden");
  const queryClient = getQueryClient();
  const [hidden, hiddenSeeds] = await Promise.all([
    queryClient.fetchQuery(trpc.recommendations.hidden.queryOptions()),
    queryClient.fetchQuery(trpc.recommendations.hiddenSeeds.queryOptions()),
  ]);
  const shown = ofRows ? hiddenSeeds.length : hidden.length;

  return (
    <div className="page page--narrow">
      <Crumb href="/recommendations">For you</Crumb>
      <PageHeader title="Hidden recommendations" />
      <LinkTabs
        label="What is hidden"
        choices={[
          {
            href: "/recommendations/hidden",
            label: "Titles",
            count: hidden.length,
            current: !ofRows,
          },
          { href: ROWS, label: "Rows", count: hiddenSeeds.length, current: ofRows },
        ]}
      />
      {shown === 0 ? (
        <div className="empty section--tight">
          <p>Nothing hidden</p>
        </div>
      ) : ofRows ? (
        <section className="panel section--tight" aria-label="Hidden rows">
          <p className="hint">For you leaves out the row of suggestions based on each of these</p>
          <ul className="rows -mx-3 mt-3">
            {hiddenSeeds.map((seed) => (
              <li key={seed.mediaId} className="row">
                <Thumb title={seed} decorative />
                <div className="min-w-0">
                  <span className="row__sub">Suggestions based on</span>
                  <Link className="row__title block" href={mediaPath(seed.type, seed.providerId)}>
                    {seed.title}
                  </Link>
                </div>
                <div className="row__end">
                  <RestoreSeed mediaId={seed.mediaId} title={seed.title} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="panel section--tight" aria-label="Hidden titles">
          <p className="hint">Titles you chose not to be suggested</p>
          <ul className="rows -mx-3 mt-3">
            {hidden.map((title) => (
              <li key={`${title.type}:${title.providerId}`} className="row">
                <Thumb title={title} decorative />
                <div className="min-w-0">
                  <Link className="row__title block" href={mediaPath(title.type, title.providerId)}>
                    {title.title}
                  </Link>
                  <div className="row__sub">
                    <Medium type={title.type} />
                    <span>{title.releaseYear ?? ""}</span>
                  </div>
                </div>
                <div className="row__end">
                  <RestoreSuggestion title={title} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
