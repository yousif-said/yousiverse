import type { Metadata } from "next";
import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { RestoreSuggestion } from "@/components/suggest/hide-suggestion";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { mediaPath } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Hidden titles" };

/** The titles the person asked not to be suggested, each with the way to let it be suggested again. */
export default async function HiddenPage() {
  await requireSession("/recommendations/hidden");
  const hidden = await getQueryClient().fetchQuery(trpc.recommendations.hidden.queryOptions());

  return (
    <div className="page page--narrow">
      <Crumb href="/recommendations">For you</Crumb>
      <PageHeader title="Hidden titles" lede="Titles you've hidden from your suggestions." />
      {hidden.length === 0 ? (
        <div className="empty">
          <p>No hidden titles yet</p>
        </div>
      ) : (
        <ul>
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
      )}
    </div>
  );
}
