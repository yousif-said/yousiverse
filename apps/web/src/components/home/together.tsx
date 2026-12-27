import { likesLine } from "@yousiverse/api/words";
import Link from "next/link";
import { Thumb } from "@/components/media/artwork";
import { TheirScore } from "@/components/people/their-score";
import { Spoiler } from "@/components/title/spoiler";
import { Avatar } from "@/components/ui/avatar";
import { Icon, type IconName } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/section-head";
import { cameThroughHeading } from "@/lib/alerts";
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
    <li className="act home-act">
      <Avatar
        username={item.username}
        name={item.personName}
        picture={item.personPicture}
        size={40}
        linked
      />
      <div className="min-w-0">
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
              {"  "}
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

function FromFollowing({ summary }: { summary: HomeSummary }) {
  const { activity, followingCount, today } = summary;
  return (
    <div className="home-panel">
      <SectionHead
        title="From users you follow"
        more={activity.length > 0 ? { href: "/people", label: "All activity" } : undefined}
      />
      {activity.length === 0 ? (
        <div className="empty">
          <p>
            {followingCount > 0
              ? "No recent activity from users you follow"
              : "Follow users to see what they watch, play, and read"}
          </p>
          <Link className="btn btn--soft btn--sm" href="/people">
            <Icon name="feed" size="sm" />
            {followingCount > 0 ? "Find more users" : "Find users to follow"}
          </Link>
        </div>
      ) : (
        <ul className="home-feed">
          {activity.map((item) => (
            <Activity key={`${item.kind}:${item.id}`} item={item} today={today} />
          ))}
        </ul>
      )}
    </div>
  );
}

function NoteGroup({
  title,
  icon,
  count,
  href,
  children,
}: {
  title: string;
  icon: IconName;
  count: number;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="notes__card" aria-label={title}>
      <div className="notes__card-head">
        <span className="notes__card-title">
          <Icon name={icon} size="sm" />
          {title}
        </span>
        <Link className="chip hover:opacity-80" href={href}>
          {count}
        </Link>
      </div>
      <ul className="notes__list">{children}</ul>
    </section>
  );
}

function NoteItem({
  href,
  primary,
  secondary,
}: {
  href: string;
  primary: string;
  secondary: string;
}) {
  return (
    <li>
      <Link className="notes__item" href={href}>
        <span className="notes__item-main">{primary}</span>
        <span className="notes__item-sub">{secondary}</span>
      </Link>
    </li>
  );
}

export function Together({ summary }: { summary: HomeSummary }) {
  const {
    cameThrough,
    discussions,
    newFollowers,
    newCurrentPicks,
    newRecommendations,
    newReplies,
    newLikes,
    news,
    today,
  } = summary;
  const hasAlerts = cameThrough.length > 0;
  const hasClubNews = discussions.length + newCurrentPicks.length > 0;
  const hasFollowers = newFollowers.length > 0;
  const hasOther = newRecommendations.length + newReplies.length + newLikes.length > 0;

  if (!hasAlerts && !hasClubNews && !hasFollowers && !hasOther) {
    return (
      <section className="section">
        <FromFollowing summary={summary} />
      </section>
    );
  }

  return (
    <section className="section duo duo--balanced">
      <FromFollowing summary={summary} />
      <div className="home-panel notes">
        <SectionHead title="Notifications" more={{ href: "/notifications", label: "See all" }} />
        <div className="notes__grid">
          {hasAlerts && (
            <NoteGroup
              title={cameThroughHeading(cameThrough)}
              icon="bell"
              count={news.alerts}
              href="/notifications?show=alerts"
            >
              {cameThrough.slice(0, 2).map((alert) => (
                <NoteItem
                  key={alert.id}
                  href="/notifications?show=alerts"
                  primary={alert.title.title}
                  secondary={alert.kind === "price_at_most" ? "Price dropped" : "Now streaming"}
                />
              ))}
            </NoteGroup>
          )}
          {hasFollowers && (
            <NoteGroup
              title="New followers"
              icon="user"
              count={news.followers}
              href="/notifications?show=followers"
            >
              {newFollowers.slice(0, 2).map((follower) => (
                <NoteItem
                  key={follower.username}
                  href={profilePath(follower.username)}
                  primary={follower.name ?? follower.username}
                  secondary={`@${follower.username}`}
                />
              ))}
            </NoteGroup>
          )}
          {newRecommendations.length > 0 && (
            <NoteGroup
              title="Recommended"
              icon="spark"
              count={news.recommended}
              href="/notifications?show=recommended"
            >
              {newRecommendations.slice(0, 2).map((each) => (
                <NoteItem
                  key={each.id}
                  href="/notifications?show=recommended"
                  primary={each.title}
                  secondary={`From ${each.from}`}
                />
              ))}
            </NoteGroup>
          )}
          {newReplies.length > 0 && (
            <NoteGroup
              title="Replies"
              icon="msg"
              count={news.replies}
              href="/notifications?show=replies"
            >
              {newReplies.slice(0, 2).map((reply) => (
                <NoteItem
                  key={reply.id}
                  href="/notifications?show=replies"
                  primary={reply.title}
                  secondary={`${reply.author ?? "A Yousiverse member"} replied`}
                />
              ))}
            </NoteGroup>
          )}
          {newLikes.length > 0 && (
            <NoteGroup
              title="Likes"
              icon="thumb-up"
              count={news.likes}
              href="/notifications?show=likes"
            >
              {newLikes.slice(0, 2).map((liked) => (
                <NoteItem
                  key={`${liked.kind}:${liked.id}`}
                  href="/notifications?show=likes"
                  primary={"threadTitle" in liked ? liked.threadTitle : liked.title}
                  secondary={likesLine(liked)}
                />
              ))}
            </NoteGroup>
          )}
          {hasClubNews && (
            <NoteGroup
              title="Clubs"
              icon="clubs"
              count={news.clubs}
              href="/notifications?show=clubs"
            >
              {newCurrentPicks.slice(0, 1).map((pick) => (
                <NoteItem
                  key={pick.club.id}
                  href={clubPath(pick.club.id)}
                  primary={pick.title}
                  secondary={`${pick.club.name} · current pick`}
                />
              ))}
              {discussions.slice(0, 2).map((thread) => (
                <NoteItem
                  key={thread.id}
                  href={discussionPath(thread.club.id, thread.id)}
                  primary={thread.title}
                  secondary={`${thread.club.name} · ${midSentence(agoLabel(dayOf(new Date(thread.activeAt)), today))}`}
                />
              ))}
            </NoteGroup>
          )}
        </div>
      </div>
    </section>
  );
}
