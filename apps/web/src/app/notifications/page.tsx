import type { RouterOutputs } from "@yousiverse/api";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { type CSSProperties, Suspense } from "react";
import { AlertEmailsSwitch } from "@/components/alerts/alert-emails-switch";
import { CameCard } from "@/components/alerts/came-card";
import { NewAlertButton } from "@/components/alerts/new-alert-button";
import { WaitingRow } from "@/components/alerts/waiting-row";
import { Thumb } from "@/components/media/artwork";
import { StatusMenu } from "@/components/media/status-menu";
import { MemberName } from "@/components/member-name";
import { DismissRecommendation } from "@/components/notifications/dismiss-recommendation";
import { LikeNews } from "@/components/notifications/like-news";
import { MarkSeen } from "@/components/notifications/mark-seen";
import { NewChip } from "@/components/notifications/new-chip";
import { NewFollowers } from "@/components/people/new-followers";
import { ReportButton } from "@/components/safety/report-button";
import { getViewer } from "@/components/shell/viewer";
import { AlertsSkeleton } from "@/components/states/page-skeletons";
import { ClubBanner } from "@/components/together/club-banner";
import {
  AcceptInvitationButton,
  DeclineInvitationButton,
} from "@/components/together/club-invitation";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/link-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHead } from "@/components/ui/section-head";
import { cameThroughHeading } from "@/lib/alerts";
import { clubPath, discussionPath } from "@/lib/clubs";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { pluralize } from "@/lib/format";
import { episodeLabel } from "@/lib/home";
import { mediaPath, reviewPath } from "@/lib/media";
import { requireSession } from "@/lib/session";
import { getQueryClient, trpc } from "@/trpc/server";

export const metadata: Metadata = { title: "Notifications" };

const TABS = ["alerts", "followers", "clubs", "recommended", "replies", "likes"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = {
  alerts: "Alerts",
  followers: "New followers",
  clubs: "Clubs",
  recommended: "Recommended",
  replies: "Replies",
  likes: "Likes",
};
const tabPath = (tab: Tab) => `/notifications?show=${tab}`;

type Reply = RouterOutputs["reviews"]["replyNews"][number];

function repliesByReview(replies: Reply[]) {
  const groups = new Map<string, { about: Reply; items: Reply[] }>();
  for (const reply of replies) {
    const group = groups.get(reply.reviewId) ?? { about: reply, items: [] };
    group.items.push(reply);
    groups.set(reply.reviewId, group);
  }
  return [...groups.values()];
}

export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  const { show } = await searchParams;
  const asked = TABS.find((tab) => tab === show);
  await requireSession(asked ? tabPath(asked) : "/notifications");
  if (!asked) {
    const shell = await getQueryClient().fetchQuery(trpc.home.shell.queryOptions());
    const fresh: Record<Tab, number> = {
      alerts: shell.alertsCameThrough,
      followers: shell.newFollowers,
      clubs: shell.clubInvitations + shell.newClubPosts,
      recommended: shell.newRecommendations,
      replies: shell.newReplies,
      likes: shell.newLikes,
    };
    redirect(tabPath(TABS.find((tab) => fresh[tab] > 0) ?? "alerts"));
  }
  return (
    <Suspense fallback={<AlertsSkeleton />}>
      <Notifications tab={asked} />
    </Suspense>
  );
}

async function Notifications({ tab }: { tab: Tab }) {
  const queryClient = getQueryClient();
  const [
    viewer,
    alertsData,
    followers,
    invitations,
    discussions,
    picks,
    recommended,
    replies,
    likes,
  ] = await Promise.all([
    getViewer(),
    tab === "alerts"
      ? queryClient.fetchQuery(trpc.alerts.mine.queryOptions())
      : { alerts: [], emails: true, limit: 100 },
    tab === "followers" ? queryClient.fetchQuery(trpc.follows.news.queryOptions()) : [],
    tab === "clubs" ? queryClient.fetchQuery(trpc.clubs.invitations.queryOptions()) : [],
    tab === "clubs" ? queryClient.fetchQuery(trpc.discussions.news.queryOptions()) : [],
    tab === "clubs" ? queryClient.fetchQuery(trpc.clubs.pickNews.queryOptions()) : [],
    tab === "recommended" ? queryClient.fetchQuery(trpc.recommend.received.queryOptions()) : [],
    tab === "replies" ? queryClient.fetchQuery(trpc.reviews.replyNews.queryOptions()) : [],
    tab === "likes" ? queryClient.fetchQuery(trpc.reactions.news.queryOptions()) : [],
  ]);
  const { alerts, emails, limit } = alertsData;
  const cameThrough = alerts.flatMap((alert) =>
    alert.triggeredAt ? { ...alert, triggeredAt: new Date(alert.triggeredAt) } : [],
  );
  const waiting = alerts.filter((alert) => !alert.triggeredAt);
  const unseen = discussions.filter((thread) => thread.newPosts > 0);
  const newPicks = picks.filter((pick) => pick.isNew);
  const fresh: Record<Tab, number> = {
    alerts:
      tab === "alerts"
        ? cameThrough.filter((alert) => alert.isNew).length
        : (viewer?.alertsCameThrough ?? 0),
    followers:
      tab === "followers"
        ? followers.filter((follower) => follower.isNew).length
        : (viewer?.newFollowers ?? 0),
    clubs:
      tab === "clubs"
        ? invitations.length + unseen.length + newPicks.length
        : (viewer?.clubInvitations ?? 0) + (viewer?.newClubPosts ?? 0),
    recommended:
      tab === "recommended"
        ? recommended.filter((each) => each.isNew).length
        : (viewer?.newRecommendations ?? 0),
    replies:
      tab === "replies" ? replies.filter((reply) => reply.isNew).length : (viewer?.newReplies ?? 0),
    likes:
      tab === "likes"
        ? likes.reduce((sum, liked) => sum + liked.newLikes, 0)
        : (viewer?.newLikes ?? 0),
  };

  return (
    <div className="page">
      <PageHeader title="Notifications" />
      <LinkTabs
        label="Kind of notification"
        className="tabs--news"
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
                  title={cameThroughHeading(cameThrough)}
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
              <SectionHead title="Still waiting" id="waiting-heading" action={<NewAlertButton />} />
              {waiting.length === 0 ? (
                <div className="empty">
                  <p>{cameThrough.length > 0 ? "No other alerts" : "No alerts yet"}</p>
                </div>
              ) : (
                <ul className="alerts-grid">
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
        <div className="section--tight">
          {followers.length === 0 ? (
            <div className="empty">
              <p>No new followers in the last 30 days</p>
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
        </div>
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
                      <ClubBanner types={club.mediaTypes} picture={club.picture} />
                    </Link>
                    <div className="min-w-0">
                      <div className="from">
                        <Avatar
                          username={club.by}
                          name={club.byName}
                          picture={club.byPicture}
                          size={28}
                          linked
                        />
                        <span>
                          Invited by <MemberName username={club.by} />
                        </span>
                      </div>
                      <Link className="row__title block" href={clubPath(club.id)}>
                        {club.name}
                      </Link>
                      <div className="row__sub">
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
          {picks.length > 0 && (
            <section
              className={invitations.length > 0 ? "section" : undefined}
              aria-labelledby="club-picks-heading"
            >
              <SectionHead title="Current picks" id="club-picks-heading" />
              <ul>
                {picks.map((pick) => (
                  <li key={pick.club.id} className="invite">
                    <Thumb title={pick} decorative />
                    <div className="min-w-0">
                      <Link className="row__title block" href={clubPath(pick.club.id)}>
                        {pick.club.name}
                      </Link>
                      <div className="row__sub">
                        <span>
                          Now on <cite>{pick.title}</cite>
                          {pick.setAt && ` · ${midSentence(agoLabel(dayOf(new Date(pick.setAt))))}`}
                        </span>
                      </div>
                    </div>
                    <div className="row__end">
                      <NewChip isNew={pick.isNew} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section
            className={invitations.length + picks.length > 0 ? "section" : undefined}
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
                    <Link className="thread" href={discussionPath(thread.club.id, thread.id)}>
                      <ClubBanner types={thread.club.mediaTypes} picture={thread.club.picture} />
                      <div>
                        <div className="thread__t">{thread.title}</div>
                        <div className="thread__s">
                          <span className="thread__club">
                            <Icon name="clubs" size="sm" />
                            <span className="sr-only">In the club </span>
                            {thread.club.name}
                          </span>
                          Last post {midSentence(agoLabel(dayOf(new Date(thread.activeAt))))}
                        </div>
                      </div>
                      <NewChip isNew={thread.newPosts > 0} count={thread.newPosts} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {unseen.length + newPicks.length > 0 && <MarkSeen kind="clubs" />}
          </section>
        </div>
      )}

      {tab === "recommended" && (
        <section className="section--tight" aria-labelledby="recommended-heading">
          <SectionHead title="Recommended by friends" id="recommended-heading" />
          {recommended.length === 0 ? (
            <div className="empty">
              <p>No recommendations yet</p>
            </div>
          ) : (
            <ul>
              {recommended.map((each) => (
                <li key={each.id} className="invite">
                  <Thumb title={each} decorative />
                  <div className="min-w-0">
                    <div className="from">
                      <Avatar
                        username={each.from}
                        name={each.fromName}
                        picture={each.fromPicture}
                        size={28}
                        linked
                      />
                      <span>
                        Recommended by <MemberName username={each.from} /> ·{" "}
                        {midSentence(agoLabel(dayOf(new Date(each.createdAt))))}
                      </span>
                      <NewChip isNew={each.isNew} />
                    </div>
                    <Link className="row__title block" href={mediaPath(each.type, each.providerId)}>
                      {each.title}
                    </Link>
                    {each.note && (
                      <p className="act__quote">
                        “{each.note}”{" "}
                        <ReportButton
                          about={{
                            subject: "note",
                            recommendationId: each.id,
                            author: each.fromName ?? each.from,
                          }}
                        />
                      </p>
                    )}
                  </div>
                  <div className="row__end">
                    <StatusMenu
                      mediaId={each.mediaId}
                      type={each.type}
                      title={each.title}
                      releaseDate={each.releaseDate}
                      releaseYear={each.releaseYear}
                      status={each.status}
                      variant="button"
                    />
                    <DismissRecommendation id={each.id} title={each.title} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {fresh.recommended > 0 && <MarkSeen kind="recommended" />}
        </section>
      )}

      {tab === "replies" && (
        <section className="section--tight" aria-label="Replies to your reviews">
          {replies.length === 0 ? (
            <div className="empty">
              <p>No replies yet</p>
            </div>
          ) : (
            <div className="reply-groups">
              {repliesByReview(replies).map(({ about, items }) => (
                <article key={about.reviewId} className="reply-group">
                  <header className="reply-group__head">
                    <Thumb title={about} decorative />
                    <div className="min-w-0 flex-1">
                      <Link
                        className="row__title block truncate"
                        href={reviewPath(about, about.reviewId, true)}
                      >
                        {about.title}
                      </Link>
                      <span className="hint">
                        {about.seasonNumber !== null &&
                          about.episodeNumber !== null &&
                          `${episodeLabel(about.seasonNumber, about.episodeNumber)} · `}
                        {pluralize(items.length, "reply", "replies")}
                      </span>
                    </div>
                  </header>
                  <ul className="reply-group__list">
                    {items.map((reply) => (
                      <li key={reply.id} className="reply-group__item">
                        <Avatar
                          username={reply.author}
                          name={reply.authorName}
                          picture={reply.authorPicture}
                          size={40}
                          linked
                        />
                        <div className="min-w-0 flex-1">
                          <div className="reply-group__meta">
                            <b>
                              <MemberName username={reply.author} />
                            </b>
                            <span className="hint" aria-hidden="true">
                              ·
                            </span>
                            <span className="hint">
                              {midSentence(agoLabel(dayOf(new Date(reply.createdAt))))}
                            </span>
                            <NewChip isNew={reply.isNew} />
                          </div>
                          <p className="act__quote">“{reply.body}”</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          )}
          {fresh.replies > 0 && <MarkSeen kind="replies" />}
        </section>
      )}

      {tab === "likes" && (
        <div className="section--tight">
          {likes.length === 0 ? (
            <div className="empty">
              <p>No likes yet</p>
            </div>
          ) : (
            <LikeNews likes={likes} />
          )}
          {fresh.likes > 0 && <MarkSeen kind="likes" />}
        </div>
      )}
    </div>
  );
}
