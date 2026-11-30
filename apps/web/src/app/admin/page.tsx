import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TestErrorReport } from "@/components/safety/test-error-report";
import { getViewer } from "@/components/shell/viewer";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { pluralize } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Review" };

type Job = { href: string; icon: IconName; title: string; what: string; waiting: string };

/** Where reviewers start: what is waiting for them, and for the owner, who the reviewers are. */
export default async function ReviewPage() {
  await requireSession("/admin");
  const viewer = await getViewer();
  // The page does not exist for anyone who is not a reviewer.
  if (!viewer?.isReviewer) notFound();

  const queryClient = getQueryClient();
  const [{ pendingCount }, reviewers] = await Promise.all([
    queryClient.fetchQuery(trpc.links.suggestions.queryOptions()),
    viewer.isOwner ? queryClient.fetchQuery(trpc.safety.reviewers.queryOptions()) : null,
  ]);
  const jobs: Job[] = [
    {
      href: "/admin/links",
      icon: "orbit",
      title: "Franchise links",
      what: "Approve or reject the links that build Youniverses, or link two titles by hand.",
      waiting: `${pluralize(pendingCount, "suggestion")} waiting`,
    },
    {
      href: "/admin/reports",
      icon: "shield",
      title: "Reports",
      what: "Read what people have reported about a person or a review, and close it.",
      waiting: `${pluralize(viewer.openReports, "report")} open`,
    },
    ...(reviewers
      ? [
          {
            href: "/admin/reviewers",
            icon: "user" as const,
            title: "Reviewers",
            what: "Choose who else may do the two jobs above. Only you can.",
            waiting: pluralize(reviewers.length, "reviewer"),
          },
        ]
      : []),
  ];

  return (
    <div className="page page--narrow">
      <PageHeader
        title="Review"
        lede={
          viewer.isOwner
            ? "You own this Yousiverse. You can do everything here, and choose who helps."
            : "You are a reviewer. Nobody else sees these pages."
        }
      />
      <ul className="rows">
        {jobs.map((job) => (
          <li key={job.href}>
            <Link
              className="row"
              href={job.href}
              style={{ gridTemplateColumns: "auto minmax(0, 1fr) auto", padding: "16px 12px" }}
            >
              <Icon name={job.icon} size="lg" />
              <span>
                <span className="row__title">{job.title}</span>
                <span className="row__sub" style={{ whiteSpace: "normal" }}>
                  {job.what}
                </span>
              </span>
              <span className="mono">{job.waiting}</span>
            </Link>
          </li>
        ))}
      </ul>
      {viewer.isOwner && (
        <p
          className="hint"
          style={{ marginTop: 28, display: "flex", gap: 12, alignItems: "center" }}
        >
          <TestErrorReport />
          <span>Checks that a failure in the app reaches your error reports.</span>
        </p>
      )}
    </div>
  );
}
