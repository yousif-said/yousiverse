import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewersForm } from "@/components/safety/reviewers-form";
import { getViewer } from "@/components/shell/viewer";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Reviewers" };

/** Who else may review links and reports. Only the owner can open or change this. */
export default async function ReviewersPage() {
  await requireSession("/admin/reviewers");
  if (!(await getViewer())?.isOwner) notFound();
  const reviewers = await getQueryClient().fetchQuery(trpc.safety.reviewers.queryOptions());

  return (
    <div className="page page--narrow">
      <Crumb href="/admin">Moderation</Crumb>
      <PageHeader
        title="Reviewers"
        lede="A reviewer can approve franchise links and read reports. They cannot choose other reviewers; only you can."
      />
      <ReviewersForm reviewers={reviewers} />
    </div>
  );
}
