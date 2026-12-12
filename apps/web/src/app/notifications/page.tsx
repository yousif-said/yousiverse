import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { type CSSProperties, Suspense } from "react";
import { AlertEmailsSwitch } from "@/components/alerts/alert-emails-switch";
import { CameCard } from "@/components/alerts/came-card";
import { NewAlertButton } from "@/components/alerts/new-alert-button";
import { WaitingRow } from "@/components/alerts/waiting-row";
import { MemberName } from "@/components/member-name";
import { MarkSeen } from "@/components/notifications/mark-seen";
import { NewFollowers } from "@/components/people/new-followers";
import { AlertsSkeleton } from "@/components/states/page-skeletons";
import { ClubBanner } from "@/components/together/club-banner";
import {
  AcceptInvitationButton,
  DeclineInvitationButton,
} from "@/components/together/club-invitation";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { clubPath, discussionPath } from "@/lib/clubs";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Notifications" };

const TABS = ["alerts", "followers", "clubs"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = {
  alerts: "Alerts",
  followers: "New followers",
  clubs: "Clubs",
};
const tabPath = (tab: Tab) => `/notifications?show=${tab}`;

export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  const { show } = await searchParams;
  const asked = TABS.find((tab) => tab === show);
  await requireSession(asked ? tabPath(asked) : "/notifications");
  // Without a tab in the address, go to the first one with something new. The tab is then in
  // the address, so marking its news as seen cannot move the person to another tab.
  if (!asked) {
    const { alertsCameThrough, newFollowers, clubInvitations, newClubPosts } =
      await getQueryClient().fetchQuery(trpc.home.shell.queryOptions());
    const fresh: Record<Tab, number> = {
      alerts: alertsCameThrough,
      followers: newFollowers,
      clubs: clubInvitations + newClubPosts,
    };
    redirect(tabPath(TABS.find((tab) => fresh[tab] > 0) ?? "alerts"));
  }
  return (
    <Suspense fallback={<AlertsSkeleton />}>
      <Notifications tab={asked} />
    </Suspense>
  );
}

/**
 * Everything waiting for the person, one kind to a tab: their alerts, who followed them, and
 * what their clubs are saying. Each tab counts only what is new.
 */
async function Notifications({ tab }: { tab: Tab }) {
  const queryClient = getQueryClient();
  const [{ alerts, emails, limit }, followers, invitations, discussions] = await Promise.all([
    queryClient.fetchQuery(trpc.alerts.mine.queryOptions()),
    queryClient.fetchQuery(trpc.follows.news.queryOptions()),
    queryClient.fetchQuery(trpc.clubs.invitations.queryOptions()),
    queryClient.fetchQuery(trpc.discussions.news.queryOptions()),
  ]);
  const cameThrough = alerts.flatMap((alert) =>
    alert.triggeredAt ? { ...alert, triggeredAt: new Date(alert.triggeredAt) } : [],
  );
  const waiting = alerts.filter((alert) => !alert.triggeredAt);
  const unseen = discussions.filter((thread) => thread.newPosts > 0);
  const fresh: Record<Tab, number> = {
    alerts: cameThrough.filter((alert) => alert.isNew).length,
    followers: followers.filter((follower) => follower.isNew).length,
    clubs: invitations.length + unseen.length,
  };

  return (
    <div className="page">
      <PageHeader title="Notifications" />
      <LinkTabs
        label="Kind of notification"
        choices={TABS.map((each) => ({
          href: tabPath(each),
          label: TAB_LABELS[each],
          count: fresh[each] > 0 ? fresh[each] : undefined,
          current: each === tab,
        }))}
      />

      {tab === "alerts" && (
        <div className="split section--tight">
          <div>
            {cameThrough.length > 0 && (
              <section aria-labelledby="came-through-heading">
                <SectionHead
                  title="Available now"
                  sub={pluralize(cameThrough.length, "alert")}
                  id="came-through-heading"
                />
                <div className="camegrid">
                  {cameThrough.map((alert) => (
                    <CameCard key={alert.id} alert={alert} removable />
                  ))}
                </div>
                {fresh.alerts > 0 && <MarkSeen kind="alerts" />}
              </section>
            )}
            <section
              className={cameThrough.length > 0 ? "section" : undefined}
              aria-labelledby="waiting-heading"
            >
              <SectionHead title="Active" id="waiting-heading" action={<NewAlertButton />} />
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
              <div
                className="bar"
                style={{ "--v": (alerts.length / limit) * 100 } as CSSProperties}
              >
                <i />
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === "followers" && (
        <section className="section--tight" aria-label="New followers">
          {followers.length === 0 ? (
            <div className="empty">
              <p>No new followers</p>
              <Link className="btn btn--soft btn--sm" href="/people?show=followers">
                All followers
              </Link>
            </div>
          ) : (
            <>
              <NewFollowers followers={followers} />
              <div className="more">
                <Link className="btn btn--soft" href="/people?show=followers">
                  All followers
                </Link>
              </div>
              {fresh.followers > 0 && <MarkSeen kind="followers" />}
            </>
          )}
        </section>
      )}

      {tab === "clubs" && (
        <div className="section--tight">
          {invitations.length > 0 && (
            <section aria-labelledby="club-invitations-heading">
              <SectionHead title="Invitations" id="club-invitations-heading" />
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
          <section
            className={invitations.length > 0 ? "section" : undefined}
            aria-labelledby="club-discussions-heading"
          >
            <SectionHead title="Discussions" id="club-discussions-heading" />
            {discussions.length === 0 ? (
              <div className="empty">
                <p>Nothing new in your clubs</p>
              </div>
            ) : (
              <ul>
                {discussions.map((thread) => (
                  <li key={thread.id}>
                    <Link
                      className="thread thread--plain"
                      href={discussionPath(thread.club.id, thread.id)}
                    >
                      <div>
                        <div className="thread__t">{thread.title}</div>
                        <div className="thread__s">
                          <span className="thread__club">
                            <Icon name="clubs" size="sm" />
                            <span className="sr-only">In the club </span>
                            {thread.club.name}
                          </span>
                          last post {midSentence(agoLabel(dayOf(new Date(thread.activeAt))))}
                        </div>
                      </div>
                      {thread.newPosts > 0 && (
                        <span className="chip">
                          <span className="mono">{thread.newPosts}</span> new
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {unseen.length > 0 && <MarkSeen kind="clubs" />}
          </section>
        </div>
      )}
    </div>
  );
}
