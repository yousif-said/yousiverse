import Link from "next/link";
import { CameCard } from "@/components/alerts/came-card";
import { Thumb } from "@/components/media/artwork";
import { NewFollowers } from "@/components/people/new-followers";
import { TheirScore } from "@/components/people/their-score";
import { Spoiler } from "@/components/title/spoiler";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { clubPath, discussionPath } from "@/lib/clubs";
import { agoLabel, dayOf, midSentence } from "@/lib/days";
import { type ActivityItem, episodeLabel, type HomeSummary } from "@/lib/home";
import { activityPhrase } from "@/lib/library";
import { mediaPath } from "@/lib/media";
import { profilePath } from "@/lib/profile";

function Activity({ item, today }: { item: ActivityItem; today: string }) {
  const titleHref = mediaPath(item.title.type, item.title.providerId);
  const episode = item.kind === "review" ? item.episode : null;
  return (
    <li className="act">
      <Avatar
        username={item.username}
        name={item.personName}
        picture={item.personPicture}
        size={40}
      />
      <div>
        <p className="act__line">
          <Link href={profilePath(item.username)} className="who">
            <b>{item.username}</b>
          </Link>{" "}
          {item.kind === "review" ? "reviewed" : activityPhrase(item.status, item.title.type)}{" "}
          <Link
            href={
              episode
                ? `${titleHref}/seasons/${episode.seasonNumber}/episodes/${episode.episodeNumber}`
                : titleHref
            }
          >
            <cite>{item.title.title}</cite>
          </Link>
          {item.rating !== null && (
            <>
              {"  "}
              <TheirScore username={item.username} value={item.rating} />
            </>
          )}
        </p>
        <p className="act__when">
          {agoLabel(dayOf(new Date(item.at)), today)}
          {episode && ` · ${episodeLabel(episode.seasonNumber, episode.episodeNumber)}`}
        </p>
        {item.kind === "review" && (
          <p className="act__quote">
            <Spoiler kept={item.kept}>“{item.body}”</Spoiler>
          </p>
        )}
      </div>
      <Thumb title={item.title} decorative />
    </li>
  );
}

/** What the people the viewer follows did lately, or the way to find people to follow. */
function FromFollowing({ summary }: { summary: HomeSummary }) {
  const { activity, followingCount, today } = summary;
  if (activity.length === 0) {
    return (
      <div>
        <SectionHead title="From users you follow" />
        <div className="empty">
          <p>
            {followingCount > 0
              ? "The users you follow have not added or reviewed anything you can see yet."
              : "Follow users to see what they are watching, playing, and reading."}
          </p>
          <Link className="btn btn--soft btn--sm" href="/people">
            <Icon name="feed" size="sm" />
            {followingCount > 0 ? "Find more users" : "Find users to follow"}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div>
      <SectionHead
        title="From users you follow"
        more={{ href: "/people", label: "All activity" }}
      />
      <ul>
        {activity.map((item) => (
          <Activity key={`${item.kind}:${item.id}`} item={item} today={today} />
        ))}
      </ul>
    </div>
  );
}

function ClubDiscussions({ summary }: { summary: HomeSummary }) {
  const { discussions, today } = summary;
  return (
    <ul>
      {discussions.map((thread) => (
        <li key={thread.id}>
          <Link className="thread thread--plain" href={discussionPath(thread.club.id, thread.id)}>
            <div>
              <div className="thread__t">{thread.title}</div>
              <div className="thread__s">
                <span className="thread__club">
                  <Icon name="clubs" size="sm" />
                  <span className="sr-only">In the club </span>
                  {thread.club.name}
                </span>
                {thread.replyCount > 0 ? "last reply" : "started"}{" "}
                {midSentence(agoLabel(dayOf(new Date(thread.activeAt)), today))}
              </div>
            </div>
            <span className="thread__n">
              <Icon name="msg" size="sm" />
              {thread.replyCount}
              <span className="sr-only">{thread.replyCount === 1 ? " reply" : " replies"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A line of news with nothing to do but open it: a pick a club moved on to, a recommendation, a reply. */
function NewsRow({
  href,
  children,
  sub,
}: {
  href: string;
  children: React.ReactNode;
  sub: string;
}) {
  return (
    <li>
      <Link className="thread thread--plain" href={href}>
        <div>
          <div className="thread__t">{children}</div>
          <div className="thread__s">{sub}</div>
        </div>
      </Link>
    </li>
  );
}

/** One kind of notification on Home, under its own small heading. */
function Kind({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <section className="notes__kind" aria-label={name}>
      <h3 className="label">{name}</h3>
      {children}
    </section>
  );
}

/**
 * The part of Home that is about other people: what those the viewer follows did, beside the
 * viewer's notifications (new followers, alerts that came through, their clubs' latest
 * discussions and new current picks, what friends recommended, and replies to their reviews).
 * With no notifications, the first stands alone.
 */
export function Together({ summary }: { summary: HomeSummary }) {
  const {
    cameThrough,
    discussions,
    newFollowers,
    newCurrentPicks,
    newRecommendations,
    newReplies,
  } = summary;
  const hasAlerts = cameThrough.length > 0;
  const hasClubNews = discussions.length + newCurrentPicks.length > 0;
  const hasFollowers = newFollowers.length > 0;
  const hasOther = newRecommendations.length + newReplies.length > 0;

  if (!hasAlerts && !hasClubNews && !hasFollowers && !hasOther) {
    return (
      <section className="section">
        <FromFollowing summary={summary} />
      </section>
    );
  }
  return (
    <section className="section duo">
      <FromFollowing summary={summary} />
      <div className="notes">
        <SectionHead title="Notifications" more={{ href: "/notifications", label: "See all" }} />
        {hasFollowers && (
          <Kind name="New followers">
            <NewFollowers followers={newFollowers} />
          </Kind>
        )}
        {hasAlerts && (
          <Kind name="Available now">
            {cameThrough.map((alert) => (
              <CameCard
                key={alert.id}
                alert={{
                  ...alert,
                  triggeredAt: alert.triggeredAt ? new Date(alert.triggeredAt) : null,
                }}
              />
            ))}
          </Kind>
        )}
        {newRecommendations.length > 0 && (
          <Kind name="Recommended to you">
            <ul>
              {newRecommendations.map((each) => (
                <NewsRow
                  key={each.id}
                  href="/notifications?show=recommended"
                  sub={`From ${each.fromName ?? each.from}`}
                >
                  <cite>{each.title}</cite>
                </NewsRow>
              ))}
            </ul>
          </Kind>
        )}
        {newReplies.length > 0 && (
          <Kind name="Replies to your reviews">
            <ul>
              {newReplies.map((reply) => (
                <NewsRow
                  key={reply.id}
                  href="/notifications?show=replies"
                  sub={`${reply.authorName ?? reply.author ?? "A Yousiverse member"} replied`}
                >
                  <cite>{reply.title}</cite>
                </NewsRow>
              ))}
            </ul>
          </Kind>
        )}
        {hasClubNews && (
          <Kind name="In your clubs">
            {newCurrentPicks.length > 0 && (
              <ul>
                {newCurrentPicks.map((pick) => (
                  <NewsRow
                    key={pick.club.id}
                    href={clubPath(pick.club.id)}
                    sub={`${pick.club.name}: current pick`}
                  >
                    <cite>{pick.title}</cite>
                  </NewsRow>
                ))}
              </ul>
            )}
            {discussions.length > 0 && <ClubDiscussions summary={summary} />}
          </Kind>
        )}
      </div>
    </section>
  );
}
