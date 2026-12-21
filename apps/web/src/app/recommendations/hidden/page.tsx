import type { Metadata } from "next";
import Link from "next/link";
import { RestoreSeed } from "@/components/find/restore-seed";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { RestoreSuggestion } from "@/components/suggest/hide-suggestion";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { mediaPath } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Hidden titles" };

export default async function HiddenPage() {
  await requireSession("/recommendations/hidden");
  const queryClient = getQueryClient();
  const [hidden, hiddenSeeds] = await Promise.all([
    queryClient.fetchQuery(trpc.recommendations.hidden.queryOptions()),
    queryClient.fetchQuery(trpc.recommendations.hiddenSeeds.queryOptions()),
  ]);

  return (
    <div className="page page--narrow">
      <Crumb href="/recommendations">For you</Crumb>
      <PageHeader title="Hidden" />
      {hidden.length === 0 && hiddenSeeds.length === 0 ? (
        <div className="empty">
          <p>Nothing hidden</p>
        </div>
      ) : (
        <>
          {hidden.length > 0 && (
            <section aria-labelledby="hidden-titles-h">
              <SectionHead id="hidden-titles-h" title="Hidden titles" />
              <ul>
                {hidden.map((title) => (
                  <li key={`${title.type}:${title.providerId}`} className="row">
                    <Thumb title={title} decorative />
                    <div className="min-w-0">
                      <Link
                        className="row__title block"
                        href={mediaPath(title.type, title.providerId)}
                      >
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
          {hiddenSeeds.length > 0 && (
            <section
              className={hidden.length > 0 ? "section" : undefined}
              aria-labelledby="hidden-rows-h"
            >
              <SectionHead id="hidden-rows-h" title="Hidden rows" />
              <ul>
                {hiddenSeeds.map((seed) => (
                  <li key={seed.mediaId} className="row">
                    <div className="min-w-0">
                      {seed.providerId ? (
                        <Link
                          className="row__title block"
                          href={mediaPath(seed.type, seed.providerId)}
                        >
                          {seed.title}
                        </Link>
                      ) : (
                        <span className="row__title block">{seed.title}</span>
                      )}
                      <div className="row__sub">
                        <Medium type={seed.type} />
                        <span>{seed.releaseYear ?? ""}</span>
                      </div>
                    </div>
                    <div className="row__end">
                      <RestoreSeed mediaId={seed.mediaId} title={seed.title} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
