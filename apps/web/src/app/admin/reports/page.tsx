import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MemberName } from "@/components/member-name";
import { SettleReport } from "@/components/safety/settle-report";
import { SuspendedUsers } from "@/components/safety/suspended-users";
import { getMe } from "@/components/shell/viewer";
import { ClubBanner } from "@/components/together/club-banner";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { Crumb, PageHeader } from "@/components/ui/page-header";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { mediaPath } from "@/lib/media";
import { profilePath } from "@/lib/profile";
import { outcomeLabel, type Reported, SUBJECTS } from "@/lib/reports";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Reports" };

const VIEWS = ["open", "resolved", "suspended"] as const;
type View = (typeof VIEWS)[number];

const isView = (value: unknown): value is View => VIEWS.includes(value as View);
const ago = (moment: string) => midSentence(agoLabel(dayOf(new Date(moment))));

function Place({ where }: { where: Reported["where"] }) {
  const { title, club, threadId, listId } = where;
  if (title?.providerId) {
    return (
      <>
        on{" "}
        <Link className="who" href={mediaPath(title.type, title.providerId)}>
          <cite>{title.title}</cite>
        </Link>
      </>
    );
  }
  if (listId) {
    return (
      <Link className="link" href={`/lists/${listId}`}>
        Open the list
      </Link>
    );
  }
  if (!club) return null;
  if (club.access === "invite_only") return <>in {club.name}, an invite-only club</>;
  return (
    <>
      in{" "}
      <Link
        className="who"
        href={threadId ? `/clubs/${club.id}/discussions/${threadId}` : `/clubs/${club.id}`}
      >
        {club.name}
      </Link>
    </>
  );
}

function Writer({ about }: { about: Reported["about"] }) {
  const who = (
    <>
      <Avatar username={about?.username} name={about?.name} picture={about?.picture} size={40} />
      <span className="min-w-0">
        <b>{about?.name ?? "A Yousiverse member"}</b>
        <span>
          {about ? `@${about.username}` : "This account is gone"}
          {about?.suspended && " · suspended"}
        </span>
      </span>
    </>
  );
  // A suspended person's profile answers "not found".
  if (!about || about.suspended) return <div className="reported__who">{who}</div>;
  return (
    <Link className="reported__who" href={profilePath(about.username)}>
      {who}
    </Link>
  );
}

function Thing({ reported }: { reported: Reported }) {
  const { subject, quoted, gone, changed, about } = reported;
  if (subject === "person" || !quoted) return null;
  const note = gone
    ? subject === "picture" || subject === "club_picture"
      ? "They have changed it since"
      : "Already deleted"
    : changed
      ? "Changed since it was reported"
      : null;
  return (
    <figure className="reported__thing">
      {subject === "picture" ? (
        <Avatar username={about?.username} name={about?.name} picture={quoted} size={96} />
      ) : subject === "club_picture" ? (
        !gone && <ClubBanner types={[]} picture={quoted} className="reported__banner" />
      ) : (
        <blockquote>{quoted}</blockquote>
      )}
      {note && <figcaption className="chip">{note}</figcaption>}
    </figure>
  );
}

function Earlier({ earlier }: { earlier: Reported["earlier"] }) {
  if (earlier.total === 0) return <p className="hint">No earlier reports about this user</p>;
  return (
    <p className="hint">
      <b className="text-[var(--fg)]">{pluralize(earlier.total, "earlier report")}</b>:{" "}
      {earlier.latest
        .map(
          ({ subject, outcome, resolvedAt }) =>
            `${midSentence(outcomeLabel(subject, outcome))}${resolvedAt ? ` ${ago(resolvedAt)}` : ""}`,
        )
        .join(", ")}
      {earlier.total > earlier.latest.length && ", and more"}
    </p>
  );
}

function ReportedCard({ reported }: { reported: Reported }) {
  const { subject, about, reports, outcome, resolvedAt, resolvedBy } = reported;
  const { name, icon } = SUBJECTS[subject];
  return (
    <li className="panel reported">
      <div className="reported__head">
        <Writer about={about} />
        <p className="reported__what">
          <span className="chip">
            <Icon name={icon} size="sm" />
            {name}
          </span>{" "}
          <Place where={reported.where} />
        </p>
      </div>
      <Thing reported={reported} />
      <div>
        <h2 className="label">{pluralize(reports.length, "report")}</h2>
        <ul className="reported__reasons">
          {reports.map((report) => (
            <li key={report.id}>
              <p>{report.reason}</p>
              <span className="hint">
                <MemberName username={report.by} /> · {ago(report.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {resolvedAt ? (
        <p className="reported__outcome">
          <Icon name="check" size="sm" />
          <b>{outcomeLabel(subject, outcome)}</b>
          <span className="hint">
            {ago(resolvedAt)}
            {resolvedBy && (
              <>
                {" "}
                by <MemberName username={resolvedBy} />
              </>
            )}
          </span>
        </p>
      ) : (
        <div className="reported__end">
          {about && <Earlier earlier={reported.earlier} />}
          <SettleReport
            reported={{
              id: reported.id,
              subject,
              gone: reported.gone,
              canSettle: reported.canSettle,
              canSuspend: reported.canSuspend,
              name: about?.name ?? null,
            }}
          />
        </div>
      )}
    </li>
  );
}

async function Reports({ view }: { view: "open" | "resolved" }) {
  const things = await getQueryClient().fetchQuery(trpc.safety.reports.queryOptions({ view }));
  if (things.length === 0) {
    return (
      <div className="empty">
        <p>{view === "open" ? "No open reports" : "No resolved reports yet"}</p>
      </div>
    );
  }
  return (
    <ul
      className="reported-list"
      aria-label={view === "open" ? "Open reports" : "Resolved reports"}
    >
      {things.map((reported) => (
        <ReportedCard key={reported.id} reported={reported} />
      ))}
    </ul>
  );
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const asked = (await searchParams).view;
  const view = isView(asked) ? asked : "open";
  await requireSession("/admin/reports");
  if (!(await getMe())?.isReviewer) notFound();
  const queryClient = getQueryClient();
  const [open, suspended] = await Promise.all([
    queryClient.fetchQuery(trpc.safety.openReports.queryOptions()),
    queryClient.fetchQuery(trpc.safety.suspended.queryOptions()),
  ]);

  return (
    <div className="page page--narrow">
      <Crumb href="/admin">Moderation</Crumb>
      <PageHeader title="Reports" lede="Nobody is told that they were reported, or by whom" />
      <LinkTabs
        label="Reports"
        choices={[
          { href: "/admin/reports", label: "Open", current: view === "open", count: open },
          {
            href: "/admin/reports?view=resolved",
            label: "Resolved",
            current: view === "resolved",
          },
          {
            href: "/admin/reports?view=suspended",
            label: "Suspended",
            current: view === "suspended",
            count: suspended.length,
          },
        ]}
      />
      <div className="section--tight">
        {view === "suspended" ? <SuspendedUsers people={suspended} /> : <Reports view={view} />}
      </div>
    </div>
  );
}
