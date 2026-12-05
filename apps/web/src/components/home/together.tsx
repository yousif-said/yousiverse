import Link from "next/link";
import { CameCard } from "@/components/alerts/came-card";
import { Thumb } from "@/components/media/artwork";
import { NewFollowers } from "@/components/people/new-followers";
import { TheirScore } from "@/components/people/their-score";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { discussionPath } from "@/lib/clubs";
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
        {item.kind === "review" && <p className="act__quote">“{item.body}”</p>}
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
        <SectionHead title="From people you follow" />
        <div className="empty">
          <p>
            {followingCount > 0
              ? "The people you follow have not added or reviewed anything you can see yet."
              : "Follow people to see what they are watching, playing, and reading."}
          </p>
          <Link className="btn btn--soft btn--sm" href="/people">
            <Icon name="feed" size="sm" />
            {followingCount > 0 ? "Find more people" : "Find people to follow"}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div>
      <SectionHead
        title="From people you follow"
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
    <>
      <SectionHead title="In your clubs" more={{ href: "/clubs", label: "Clubs" }} />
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
    </>
  );
}

/**
 * The part of Home that is about other people: what those the viewer follows did, beside the
 * viewer's new followers, their alerts that came through, and their clubs' latest discussions. With nothing for
 * the second column, the first stands alone.
 */
export function Together({ summary }: { summary: HomeSummary }) {
  const { cameThrough, discussions, newFollowers } = summary;
  const hasAlerts = cameThrough.length > 0;
  const hasDiscussions = discussions.length > 0;
  const hasFollowers = newFollowers.length > 0;

  if (!hasAlerts && !hasDiscussions && !hasFollowers) {
    return (
      <section className="section">
        <FromFollowing summary={summary} />
      </section>
    );
  }
  return (
    <section className="section duo">
      <FromFollowing summary={summary} />
      <div>
        {hasFollowers && (
          <div>
            <SectionHead
              title="New followers"
              more={{ href: "/notifications?show=followers", label: "All notifications" }}
            />
            <NewFollowers followers={newFollowers} />
          </div>
        )}
        {hasAlerts && (
          <div className={hasFollowers ? "section" : undefined}>
            <SectionHead
              title="Available now"
              more={{ href: "/notifications?show=alerts", label: "All alerts" }}
            />
            {cameThrough.map((alert) => (
              <CameCard
                key={alert.id}
                alert={{
                  ...alert,
                  triggeredAt: alert.triggeredAt ? new Date(alert.triggeredAt) : null,
                }}
              />
            ))}
          </div>
        )}
        {hasDiscussions && (
          <div className={hasFollowers || hasAlerts ? "section" : undefined}>
            <ClubDiscussions summary={summary} />
          </div>
        )}
      </div>
    </section>
  );
}
