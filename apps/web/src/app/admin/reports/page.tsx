import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResolveReport } from "@/components/safety/resolve-report";
import { getViewer } from "@/components/shell/viewer";
import { ClubBanner } from "@/components/together/club-banner";
import { Avatar } from "@/components/ui/avatar";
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
    <Link className="who" href={profilePath(username)}>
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
    <li className="panel report">
      <p className="hint">
        <Person username={report.reporter} /> reported{" "}
        {report.subject === "review" ? "a review by " : ""}
        {report.subject === "reply" ? "a reply by " : ""}
        {report.subject === "picture" ? "the picture of " : ""}
        {report.subject === "club_picture"
          ? `the banner of ${report.clubName ?? "a deleted club"}, run by `
          : ""}
        <Person username={report.about} /> ·{" "}
        {agoLabel(dayOf(new Date(report.createdAt))).toLowerCase()}
      </p>
      <p className="report__reason">{report.reason}</p>
      {report.subject === "picture" && report.quoted && (
        <figure className="report__picture">
          <Avatar
            username={report.about}
            name={report.aboutName}
            picture={report.quoted}
            size={96}
          />
          <figcaption className="hint">
            {report.pictureStillShown
              ? "The picture as it was reported. They still show it."
              : "The picture as it was reported. They no longer show it."}
          </figcaption>
        </figure>
      )}
      {report.subject === "club_picture" && report.quoted && (
        <figure className="report__picture">
          {report.pictureStillShown && (
            <ClubBanner types={[]} picture={report.quoted} className="report__banner" />
          )}
          <figcaption className="hint">
            {report.pictureStillShown
              ? "The banner as it was reported. The club still shows it."
              : "The club no longer shows this banner."}
          </figcaption>
        </figure>
      )}
      {report.subject === "review" && report.quoted && (
        <blockquote className="dim report__quote">
          {report.quoted}
          <footer className="hint">
            {reviewAt ? (
              <>
                The review, on{" "}
                <Link className="who" href={reviewAt}>
                  <cite>{report.title}</cite>
                </Link>
                , as it was when reported.
              </>
            ) : (
              "The review has since been deleted."
            )}
          </footer>
        </blockquote>
      )}
      {report.subject === "reply" && report.quoted && (
        <blockquote className="dim report__quote">
          {report.quoted}
          <footer className="hint">
            {!report.replyId ? (
              "The reply has since been deleted."
            ) : reviewAt ? (
              <>
                The reply, under a review of{" "}
                <Link className="who" href={reviewAt}>
                  <cite>{report.title}</cite>
                </Link>
                , as it was when reported.
              </>
            ) : (
              "The reply, as it was when reported."
            )}
          </footer>
        </blockquote>
      )}
      <div className="report__end">
        {report.resolvedAt ? (
          <span className="chip">
            Closed {agoLabel(dayOf(new Date(report.resolvedAt))).toLowerCase()}
          </span>
        ) : (
          <ResolveReport
            reportId={report.id}
            removes={
              report.subject === "reply"
                ? report.replyId
                  ? "reply"
                  : null
                : report.subject === "review" && reviewAt !== null
                  ? "review"
                  : report.pictureStillShown
                    ? "picture"
                    : null
            }
          />
        )}
      </div>
    </li>
  );
}

export default async function ReportsPage() {
  await requireSession("/admin/reports");
  if (!(await getViewer())?.isReviewer) notFound();
  const reports = await getReports();
  const open = reports.filter((report) => !report.resolvedAt);
  const closed = reports.filter((report) => report.resolvedAt);

  return (
    <div className="page page--narrow">
      <Crumb href="/admin">Moderation</Crumb>
      <PageHeader title="Reports" lede="Nobody is notified after being reported" />
      {reports.length === 0 && (
        <div className="empty">
          <p>No reports yet</p>
        </div>
      )}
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
