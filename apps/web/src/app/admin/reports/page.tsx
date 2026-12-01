import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResolveReport } from "@/components/safety/resolve-report";
import { getViewer } from "@/components/shell/viewer";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { agoLabel, dayOf } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { profilePath } from "@/lib/profile";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Reports" };

type Report = Awaited<ReturnType<typeof getReports>>[number];

function getReports() {
  return getQueryClient().fetchQuery(trpc.safety.reports.queryOptions());
}

const Person = ({ username }: { username: string | null }) =>
  username ? (
    <Link className="link" href={profilePath(username)}>
      @{username}
    </Link>
  ) : (
    <>someone whose account is gone</>
  );

function ReportCard({ report }: { report: Report }) {
  const reviewAt =
    report.reviewId && report.titleType && report.titleProviderId
      ? mediaPath(report.titleType, report.titleProviderId)
      : null;
  return (
    <li className="panel" style={{ marginTop: 14 }}>
      <p className="hint">
        <Person username={report.reporter} /> reported{" "}
        {report.subject === "review" ? "a review by " : ""}
        <Person username={report.about} /> ·{" "}
        {agoLabel(dayOf(new Date(report.createdAt))).toLowerCase()}
      </p>
      <p style={{ marginTop: 10, whiteSpace: "pre-line" }}>{report.reason}</p>
      {report.quoted && (
        <blockquote
          className="dim"
          style={{
            marginTop: 12,
            paddingLeft: 14,
            borderLeft: "2px solid var(--line)",
            whiteSpace: "pre-line",
          }}
        >
          {report.quoted}
          <footer className="hint" style={{ marginTop: 6 }}>
            {reviewAt ? (
              <>
                The review, on{" "}
                <Link className="link" href={reviewAt}>
                  {report.title}
                </Link>
                , as it was when reported.
              </>
            ) : (
              "The review has since been deleted."
            )}
          </footer>
        </blockquote>
      )}
      <div style={{ marginTop: 16 }}>
        {report.resolvedAt ? (
          <span className="chip">
            Closed {agoLabel(dayOf(new Date(report.resolvedAt))).toLowerCase()}
          </span>
        ) : (
          <ResolveReport reportId={report.id} hasReview={reviewAt !== null} />
        )}
      </div>
    </li>
  );
}

/** What people have reported, the open ones first. For reviewers. */
export default async function ReportsPage() {
  await requireSession("/admin/reports");
  if (!(await getViewer())?.isReviewer) notFound();
  const reports = await getReports();
  const open = reports.filter((report) => !report.resolvedAt);
  const closed = reports.filter((report) => report.resolvedAt);

  return (
    <div className="page page--narrow">
      <Crumb href="/admin">Review</Crumb>
      <PageHeader
        title="Reports"
        lede="Nobody who was reported is told who reported them. Closing a report tells nobody either."
      />
      {reports.length === 0 && <div className="empty">Nobody has reported anything.</div>}
      {open.length > 0 && (
        <section aria-labelledby="open-reports">
          <SectionHead id="open-reports" title="Open" sub={pluralize(open.length, "report")} />
          <ul>
            {open.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </ul>
        </section>
      )}
      {closed.length > 0 && (
        <section
          className={open.length > 0 ? "section" : undefined}
          aria-labelledby="closed-reports"
        >
          <SectionHead id="closed-reports" title="Closed" />
          <ul>
            {closed.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
