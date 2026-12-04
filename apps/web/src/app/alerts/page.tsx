import type { Metadata } from "next";
import Link from "next/link";
import { type CSSProperties, Suspense } from "react";
import { AlertEmailsSwitch } from "@/components/alerts/alert-emails-switch";
import { CameCard } from "@/components/alerts/came-card";
import { NewAlertButton } from "@/components/alerts/new-alert-button";
import { WaitingRow } from "@/components/alerts/waiting-row";
import { MemberName } from "@/components/member-name";
import { MarkFollowersSeen } from "@/components/people/mark-followers-seen";
import { NewFollowers } from "@/components/people/new-followers";
import { AlertsSkeleton } from "@/components/states/page-skeletons";
import { ClubBanner } from "@/components/together/club-banner";
import {
  AcceptInvitationButton,
  DeclineInvitationButton,
} from "@/components/together/club-invitation";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { clubPath } from "@/lib/clubs";
import { pluralize } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Alerts" };

export default async function AlertsPage() {
  await requireSession("/alerts");
  return (
    <Suspense fallback={<AlertsSkeleton />}>
      <Alerts />
    </Suspense>
  );
}

async function Alerts() {
  const queryClient = getQueryClient();
  const [{ alerts, emails, limit }, followers, invitations] = await Promise.all([
    queryClient.fetchQuery(trpc.alerts.mine.queryOptions()),
    queryClient.fetchQuery(trpc.follows.news.queryOptions()),
    queryClient.fetchQuery(trpc.clubs.invitations.queryOptions()),
  ]);
  const cameThrough = alerts.flatMap((alert) =>
    alert.triggeredAt ? { ...alert, triggeredAt: new Date(alert.triggeredAt) } : [],
  );
  const waiting = alerts.filter((alert) => !alert.triggeredAt);
  // The first part of the column sits under the page's head; each one after it is a section apart.
  const people = followers.length > 0 || invitations.length > 0;
  const apart = (afterSomething: boolean) => (afterSomething ? "section" : undefined);

  return (
    <div className="page">
      <PageHeader title="Alerts" />
      <div className="split">
        <div>
          {followers.length > 0 && (
            <section aria-labelledby="new-followers-heading">
              <SectionHead
                title="New followers"
                id="new-followers-heading"
                more={{ href: "/people?show=followers", label: "All followers" }}
              />
              <NewFollowers followers={followers} />
              {followers.some((follower) => follower.isNew) && <MarkFollowersSeen />}
            </section>
          )}
          {invitations.length > 0 && (
            <section
              className={apart(followers.length > 0)}
              aria-labelledby="club-invitations-heading"
            >
              <SectionHead title="Club invitations" id="club-invitations-heading" />
              <ul>
                {invitations.map((club) => (
                  <li key={club.id} className="invite">
                    <Link href={clubPath(club.id)} aria-hidden="true" tabIndex={-1}>
                      <ClubBanner types={club.mediaTypes} />
                    </Link>
                    <div className="min-w-0">
                      <Link className="row__title block" href={clubPath(club.id)}>
                        {club.name}
                      </Link>
                      <div className="row__sub">
                        <span>
                          Invited by <MemberName username={club.by} />
                        </span>
                        <span>{pluralize(club.memberCount, "member")}</span>
                      </div>
                    </div>
                    <div className="row__end">
                      <AcceptInvitationButton club={{ id: club.id, name: club.name }} />
                      <DeclineInvitationButton club={{ id: club.id, name: club.name }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {cameThrough.length > 0 && (
            <section className={apart(people)} aria-labelledby="came-through-heading">
              <SectionHead
                title="Came through"
                sub={pluralize(cameThrough.length, "alert")}
                id="came-through-heading"
              />
              <div className="camegrid">
                {cameThrough.map((alert) => (
                  <CameCard key={alert.id} alert={alert} removable />
                ))}
              </div>
            </section>
          )}
          <section
            className={apart(people || cameThrough.length > 0)}
            aria-labelledby="waiting-heading"
          >
            <SectionHead title="Alerts" id="waiting-heading" action={<NewAlertButton />} />
            {waiting.length === 0 ? (
              <div className="empty">
                <p>No alerts yet</p>
              </div>
            ) : (
              <ul>
                {waiting.map((alert) => (
                  <WaitingRow key={alert.id} alert={alert} />
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="flex flex-col gap-4.5">
          <div className="panel">
            <div className="kv">
              <div>
                <b>Email me</b>
              </div>
              <AlertEmailsSwitch enabled={emails} />
            </div>
          </div>
          <div className="panel">
            <div className="panel__head">
              <h2 className="panel__title">Alerts in use</h2>
              <span className="mono hint">
                {alerts.length} of {limit}
              </span>
            </div>
            <div className="bar" style={{ "--v": (alerts.length / limit) * 100 } as CSSProperties}>
              <i />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
