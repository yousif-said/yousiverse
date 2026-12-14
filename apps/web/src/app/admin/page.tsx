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

export const metadata: Metadata = { title: "Moderation" };

type Job = { href: string; icon: IconName; title: string; what: string; waiting: string };

export default async function ReviewPage() {
  await requireSession("/admin");
  const viewer = await getViewer();
  if (!viewer?.isReviewer) notFound();

  const queryClient = getQueryClient();
  const [{ pendingCount }, creators, reviewers] = await Promise.all([
    queryClient.fetchQuery(trpc.links.suggestions.queryOptions()),
    queryClient.fetchQuery(trpc.creators.featured.queryOptions()),
    viewer.isOwner ? queryClient.fetchQuery(trpc.safety.reviewers.queryOptions()) : null,
  ]);
  const jobs: Job[] = [
    {
      href: "/admin/links",
      icon: "orbit",
      title: "Check Youniverse links",
      what: "Approve and reject suggested links, or link two titles yourself.",
      waiting: `${pluralize(pendingCount, "suggestion")} waiting`,
    },
    {
      href: "/admin/creators",
      icon: "spark",
      title: "Choose creators",
      what: "Add and remove the creators on the Youniverses page.",
      waiting: pluralize(creators.length, "creator"),
    },
    {
      href: "/admin/reports",
      icon: "shield",
      title: "Handle reports",
      what: "Remove reported reviews and profile pictures.",
      waiting: `${pluralize(viewer.openReports, "report")} open`,
    },
    ...(reviewers
      ? [
          {
            href: "/admin/reviewers",
            icon: "user" as const,
            title: "Choose reviewers",
            what: "Only the owner can add or remove reviewers.",
            waiting: pluralize(reviewers.length, "reviewer"),
          },
        ]
      : []),
  ];

  return (
    <div className="page page--narrow">
      <PageHeader title="Moderation" />
      <ul className="jobs">
        {jobs.map((job) => (
          <li key={job.href}>
            <Link className="job" href={job.href}>
              <span className="job__mark">
                <Icon name={job.icon} />
              </span>
              <span className="min-w-0">
                <span className="job__title">{job.title}</span>
                <span className="job__what">{job.what}</span>
              </span>
              <span className="chip chip--line mono">{job.waiting}</span>
              <Icon name="arrow-r" size="sm" />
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
