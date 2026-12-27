import type { Database } from "@yousiverse/db";
import {
  alerts,
  clubInvites,
  clubMembers,
  clubPicks,
  clubs,
  episodes,
  follows,
  libraryEntries,
  lists,
  media,
  mediaTypes,
  profiles,
  ratings,
  reactions,
  reports,
  reviewReplies,
  reviews,
  seasons,
  streamingOffers,
  streamingServices,
  titleRecommendations,
  userSubscriptions,
  users,
} from "@yousiverse/db/schema";
import {
  and,
  asc,
  between,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { addDays, usToday } from "../calendar/dates";
import { PROVIDER_FOR } from "../catalog/import";
import { countClubNews, findClubNews, findCurrentPickNews } from "../club-news";
import { shownName, shownPicture } from "../people";
import { progressFor } from "../progress";
import { findLikeNews, newLikeFor } from "../reactions";
import { remembered } from "../shared-cache";
import { spoilerKeptFrom } from "../spoilers";
import { hasPage, titleSummary, withPages } from "../titles";
import { type Context, isOwner, protectedProcedure, publicProcedure, router } from "../trpc";
import { notBlocked, visibleToOthers } from "../visibility";
import { WALL_TITLES } from "../wall";
import { SAME_ACT_MS } from "./feed";
import { findLatestFollowers } from "./follows";
import { findRecommended } from "./recommend";
import { findReplyNews } from "./reviews";

const DAYS_AHEAD = 90;
const COMING_UP_SHOWN = 8;
const IN_PROGRESS_CONSIDERED = 12;
const UNDER_THE_LEAD = 8;
const READY_SHOWN = 12;
const ACTIVITY_SHOWN = 3;
const ACTIVITY_READ = ACTIVITY_SHOWN * 2;
const CAME_THROUGH_SHOWN = 3;
const NEWS_SHOWN = 3;

const newestPickHue = sql<number | null>`(
  select ${media.artHue} from ${clubPicks}
  inner join ${media} on ${media.id} = ${clubPicks.mediaId}
  where ${clubPicks.clubId} = ${clubs.id}
    and ${media.type} = any(${clubs.mediaTypes})
    and ${media.providerId} is not null
  order by ${clubPicks.createdAt} desc, ${media.title}
  limit 1
)`;

function withTitlePages<Row extends { title: { providerId: string | null } }>(rows: Row[]) {
  return rows.flatMap((row) => {
    const [title] = withPages([row.title]);
    return title ? { ...row, title } : [];
  });
}

async function findInProgress(db: Database, userId: string, today: string) {
  const underWay = and(eq(libraryEntries.userId, userId), eq(libraryEntries.status, "in_progress"));
  const [[inAll], recent] = await Promise.all([
    db
      .select({ count: count() })
      .from(libraryEntries)
      .innerJoin(media, eq(media.id, libraryEntries.mediaId))
      .where(and(underWay, hasPage)),
    db
      .select({ ...titleSummary, updatedAt: libraryEntries.updatedAt })
      .from(libraryEntries)
      .innerJoin(media, eq(media.id, libraryEntries.mediaId))
      .where(and(underWay, hasPage))
      .orderBy(desc(libraryEntries.updatedAt), asc(media.title))
      .limit(IN_PROGRESS_CONSIDERED),
  ]);
  const total = inAll?.count ?? 0;
  const titles = withPages(recent);
  const progress = await progressFor(
    db,
    userId,
    titles.map((title) => title.mediaId),
  );
  const entries = titles.map((title) => ({
    ...title,
    progress: progress.get(title.mediaId) ?? null,
  }));

  type Entry = (typeof entries)[number];
  const nextEpisodeOf = (entry: Entry) =>
    entry.progress?.kind === "episodes" ? entry.progress.next : null;
  const hasEpisodeOut = (entry: Entry) => {
    const airDate = nextEpisodeOf(entry)?.airDate;
    return typeof airDate === "string" && airDate <= today;
  };
  const lead = entries.find(hasEpisodeOut) ?? entries[0];
  if (!lead) return { total, lead: null, others: [] };

  const shown = [lead, ...entries.filter((entry) => entry !== lead).slice(0, UNDER_THE_LEAD)];
  const places = shown.flatMap((entry) => {
    const next = nextEpisodeOf(entry);
    return next ? { mediaId: entry.mediaId, ...next } : [];
  });
  const found =
    places.length === 0
      ? []
      : await db
          .select({
            mediaId: seasons.mediaId,
            id: episodes.id,
            runtimeMinutes: episodes.runtimeMinutes,
          })
          .from(episodes)
          .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
          .where(
            or(
              ...places.map((place) =>
                and(
                  eq(seasons.mediaId, place.mediaId),
                  eq(seasons.seasonNumber, place.seasonNumber),
                  eq(episodes.episodeNumber, place.episodeNumber),
                ),
              ),
            ),
          );
  const [first, ...others] = shown.map((entry) => {
    const episode = found.find((each) => each.mediaId === entry.mediaId);
    return {
      ...entry,
      nextEpisode: episode ? { id: episode.id, runtimeMinutes: episode.runtimeMinutes } : null,
    };
  });
  return { total, lead: first ?? null, others };
}

async function findComingUp(db: Database, userId: string, today: string) {
  const until = addDays(today, DAYS_AHEAD);
  const inLibrary = and(
    isNotNull(media.providerId),
    inArray(
      media.id,
      db
        .select({ mediaId: libraryEntries.mediaId })
        .from(libraryEntries)
        .where(and(eq(libraryEntries.userId, userId), ne(libraryEntries.status, "dropped"))),
    ),
  );

  const [releases, airings] = await Promise.all([
    db
      .select({ title: titleSummary, date: media.releaseDate })
      .from(media)
      .where(and(inLibrary, ne(media.type, "tv"), between(media.releaseDate, today, until)))
      .orderBy(asc(media.releaseDate), asc(media.title))
      .limit(COMING_UP_SHOWN),
    db
      .selectDistinctOn([media.id], {
        title: titleSummary,
        date: episodes.airDate,
        seasonNumber: seasons.seasonNumber,
        episodeNumber: episodes.episodeNumber,
      })
      .from(episodes)
      .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
      .innerJoin(media, eq(media.id, seasons.mediaId))
      .where(and(inLibrary, between(episodes.airDate, today, until)))
      .orderBy(
        asc(media.id),
        asc(episodes.airDate),
        asc(seasons.seasonNumber),
        asc(episodes.episodeNumber),
      ),
  ]);

  const entries = [
    ...withTitlePages(releases).flatMap(({ date, title }) =>
      date ? { kind: "release" as const, date, title } : [],
    ),
    ...withTitlePages(airings).flatMap(({ date, ...airing }) =>
      date ? { kind: "episode" as const, date, ...airing } : [],
    ),
  ];
  entries.sort(
    (a, b) => a.date.localeCompare(b.date) || a.title.title.localeCompare(b.title.title),
  );
  return entries.slice(0, COMING_UP_SHOWN);
}

async function findReadyToWatch(db: Database, userId: string) {
  const rows = await db
    .select({
      ...titleSummary,
      service: { name: streamingServices.name, logoUrl: streamingServices.logoUrl },
    })
    .from(libraryEntries)
    .innerJoin(media, eq(media.id, libraryEntries.mediaId))
    .innerJoin(
      streamingOffers,
      and(eq(streamingOffers.mediaId, media.id), eq(streamingOffers.kind, "subscription")),
    )
    .innerJoin(
      userSubscriptions,
      and(
        eq(userSubscriptions.serviceId, streamingOffers.serviceId),
        eq(userSubscriptions.userId, userId),
      ),
    )
    .innerJoin(streamingServices, eq(streamingServices.id, streamingOffers.serviceId))
    .where(
      and(
        eq(libraryEntries.userId, userId),
        eq(libraryEntries.status, "want"),
        inArray(media.type, ["movie", "tv"]),
      ),
    )
    .orderBy(
      desc(libraryEntries.updatedAt),
      asc(media.title),
      sql`${streamingServices.rank} asc nulls last`,
      asc(streamingServices.name),
    );

  const titles = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    if (!titles.has(row.mediaId)) titles.set(row.mediaId, row);
  }
  return withPages([...titles.values()]).slice(0, READY_SHOWN);
}

async function findFollowedActivity(db: Database, viewerId: string) {
  const followed = db
    .select({ id: follows.followedId })
    .from(follows)
    .where(eq(follows.followerId, viewerId));

  const [libraryChanges, newReviews] = await Promise.all([
    db
      .select({
        id: libraryEntries.id,
        at: libraryEntries.updatedAt,
        username: profiles.username,
        personName: shownName,
        personPicture: shownPicture,
        status: libraryEntries.status,
        rating: ratings.value,
        title: titleSummary,
      })
      .from(libraryEntries)
      .innerJoin(profiles, eq(profiles.userId, libraryEntries.userId))
      .innerJoin(media, eq(media.id, libraryEntries.mediaId))
      .leftJoin(
        ratings,
        and(
          eq(ratings.userId, libraryEntries.userId),
          eq(ratings.mediaId, libraryEntries.mediaId),
          isNull(ratings.episodeId),
        ),
      )
      .where(
        and(
          inArray(libraryEntries.userId, followed),
          visibleToOthers(viewerId, libraryEntries.userId, libraryEntries.visibility),
          isNotNull(media.providerId),
        ),
      )
      .orderBy(desc(libraryEntries.updatedAt))
      .limit(ACTIVITY_READ),
    db
      .select({
        id: reviews.id,
        at: reviews.createdAt,
        username: profiles.username,
        personName: shownName,
        personPicture: shownPicture,
        body: reviews.body,
        spoiler: reviews.spoiler,
        kept: spoilerKeptFrom(viewerId),
        rating: ratings.value,
        seasonNumber: seasons.seasonNumber,
        episodeNumber: episodes.episodeNumber,
        title: titleSummary,
      })
      .from(reviews)
      .innerJoin(profiles, eq(profiles.userId, reviews.userId))
      .innerJoin(media, eq(media.id, reviews.mediaId))
      .leftJoin(episodes, eq(episodes.id, reviews.episodeId))
      .leftJoin(seasons, eq(seasons.id, episodes.seasonId))
      .leftJoin(
        ratings,
        and(
          eq(ratings.userId, reviews.userId),
          eq(ratings.mediaId, reviews.mediaId),
          sql`${ratings.episodeId} is not distinct from ${reviews.episodeId}`,
        ),
      )
      .where(
        and(
          inArray(reviews.userId, followed),
          visibleToOthers(viewerId, reviews.userId, reviews.visibility),
          isNotNull(media.providerId),
        ),
      )
      .orderBy(desc(reviews.createdAt))
      .limit(ACTIVITY_READ),
  ]);

  const reviewed = withTitlePages(newReviews).map(({ seasonNumber, episodeNumber, ...review }) => ({
    kind: "review" as const,
    ...review,
    episode:
      seasonNumber !== null && episodeNumber !== null ? { seasonNumber, episodeNumber } : null,
  }));
  const personAndTitle = (item: { username: string; title: { mediaId: string } }) =>
    `${item.username}:${item.title.mediaId}`;
  const reviewedAt = new Map(
    reviewed
      .filter((review) => !review.episode)
      .map((review) => [personAndTitle(review), review.at]),
  );
  const changed = withTitlePages(libraryChanges)
    .filter((change) => {
      const laterReview = reviewedAt.get(personAndTitle(change));
      return !laterReview || change.at.getTime() - laterReview.getTime() > SAME_ACT_MS;
    })
    .map((change) => ({ kind: "library" as const, ...change }));

  const items = [...changed, ...reviewed];
  items.sort((a, b) => b.at.getTime() - a.at.getTime());
  return items.slice(0, ACTIVITY_SHOWN);
}

async function findCameThrough(db: Database, userId: string) {
  const fired = await db
    .select({
      id: alerts.id,
      kind: alerts.kind,
      outcome: alerts.outcome,
      triggeredAt: alerts.triggeredAt,
      title: titleSummary,
      total: sql<number>`count(*) over ()::int`,
    })
    .from(alerts)
    .innerJoin(media, eq(media.id, alerts.mediaId))
    .where(
      and(
        eq(alerts.userId, userId),
        isNotNull(alerts.triggeredAt),
        isNull(alerts.seenAt),
        isNotNull(media.providerId),
      ),
    )
    .orderBy(desc(alerts.triggeredAt), desc(alerts.id))
    .limit(CAME_THROUGH_SHOWN);
  return {
    count: fired[0]?.total ?? 0,
    shown: withTitlePages(fired).map(({ total: _, ...alert }) => alert),
  };
}

type SignedIn = Context & { session: NonNullable<Context["session"]> };

async function findMe({ db, session }: SignedIn) {
  const [me] = await db
    .select({
      name: sql<string>`coalesce(${shownName}, ${users.name})`,
      username: profiles.username,
      firstName: profiles.firstName,
      defaultVisibility: profiles.defaultVisibility,
      role: profiles.role,
      collapsed: profiles.collapsed,
      picture: shownPicture,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, session.user.id));
  const owner = isOwner(session);
  return {
    name: me?.name ?? "",
    username: me?.username ?? null,
    picture: me?.picture ?? null,
    needsSetup: !me?.username || !me.firstName,
    defaultVisibility: me?.defaultVisibility ?? null,
    collapsed: me?.collapsed ?? [],
    isReviewer: owner || me?.role === "reviewer",
    isOwner: owner,
  };
}

export const homeRouter = router({
  /** What every page waits for. The rest of the sidebar is in `shell`, which the web app streams in after. */
  me: protectedProcedure.query(({ ctx }) => findMe(ctx)),

  shell: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [me, [news], joined, own] = await Promise.all([
      findMe(ctx),
      ctx.db
        .select({
          clubPostsSeenAt: profiles.clubPostsSeenAt,
          alertsCameThrough: sql<number>`(select count(*)::int from ${alerts} where ${alerts.userId} = ${userId} and ${alerts.triggeredAt} is not null and ${alerts.seenAt} is null and exists (select 1 from ${media} where ${media.id} = ${alerts.mediaId} and ${media.providerId} is not null))`,
          newFollowers: sql<number>`(select count(*)::int from ${follows} where ${follows.followedId} = ${userId} and ${follows.seenAt} is null)`,
          clubInvitations: sql<number>`(select count(*)::int from ${clubInvites} where ${clubInvites.userId} = ${userId})`,
          newRecommendations: sql<number>`(select count(*)::int from ${titleRecommendations} where ${titleRecommendations.toId} = ${userId} and ${titleRecommendations.seenAt} is null and ${titleRecommendations.dismissedAt} is null and ${notBlocked(userId, titleRecommendations.fromId)})`,
          newReplies: sql<number>`(select count(*)::int from ${reviewReplies} inner join ${reviews} on ${reviews.id} = ${reviewReplies.reviewId} where ${reviews.userId} = ${userId} and ${reviewReplies.seenAt} is null and ${reviewReplies.userId} <> ${userId} and ${notBlocked(userId, reviewReplies.userId)})`,
          newLikes: sql<number>`(select count(*)::int from ${reactions} where ${newLikeFor(userId)})`,
        })
        .from(users)
        .leftJoin(profiles, eq(profiles.userId, users.id))
        .where(eq(users.id, userId)),
      ctx.db
        .select({ id: clubs.id, name: clubs.name, hue: newestPickHue })
        .from(clubs)
        .innerJoin(clubMembers, eq(clubMembers.clubId, clubs.id))
        .where(eq(clubMembers.userId, userId))
        .orderBy(asc(clubs.name)),
      ctx.db
        .select({ id: lists.id, name: lists.name })
        .from(lists)
        .where(eq(lists.userId, userId))
        .orderBy(asc(lists.name)),
    ]);
    const [openReports, newClubPosts] = await Promise.all([
      me.isReviewer ? ctx.db.$count(reports, isNull(reports.resolvedAt)) : 0,
      joined.length > 0 ? countClubNews(ctx.db, userId, news?.clubPostsSeenAt ?? null) : 0,
    ]);
    return {
      ...me,
      openReports,
      clubs: joined,
      lists: own,
      alertsCameThrough: news?.alertsCameThrough ?? 0,
      newFollowers: news?.newFollowers ?? 0,
      clubInvitations: news?.clubInvitations ?? 0,
      newClubPosts,
      newRecommendations: news?.newRecommendations ?? 0,
      newReplies: news?.newReplies ?? 0,
      newLikes: news?.newLikes ?? 0,
    };
  }),

  summary: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const today = usToday();
    const [
      librarySize,
      followingCount,
      inProgress,
      comingUp,
      ready,
      activity,
      cameThrough,
      discussions,
      latestFollowers,
      currentPicks,
      recommended,
      replies,
      likes,
    ] = await Promise.all([
      ctx.db.$count(libraryEntries, eq(libraryEntries.userId, userId)),
      ctx.db.$count(follows, eq(follows.followerId, userId)),
      findInProgress(ctx.db, userId, today),
      findComingUp(ctx.db, userId, today),
      findReadyToWatch(ctx.db, userId),
      findFollowedActivity(ctx.db, userId),
      findCameThrough(ctx.db, userId),
      findClubNews(ctx.db, userId),
      findLatestFollowers(ctx.db, userId),
      findCurrentPickNews(ctx.db, userId),
      findRecommended(ctx.db, userId),
      findReplyNews(ctx.db, userId),
      findLikeNews(ctx.db, userId),
    ]);
    const newFollowers = latestFollowers.filter((follower) => follower.isNew);
    const newDiscussions = discussions.filter((thread) => thread.newPosts > 0);
    const newCurrentPicks = currentPicks.filter((pick) => pick.isNew);
    const newRecommendations = recommended.filter((each) => each.isNew);
    const newReplies = replies.filter((reply) => reply.isNew);
    return {
      today,
      librarySize,
      followingCount,
      inProgress,
      comingUp,
      ready,
      activity,
      cameThrough: cameThrough.shown,
      discussions: newDiscussions.slice(0, NEWS_SHOWN),
      newFollowers: newFollowers.slice(0, NEWS_SHOWN),
      newCurrentPicks: newCurrentPicks.slice(0, NEWS_SHOWN),
      newRecommendations: newRecommendations.slice(0, NEWS_SHOWN),
      newReplies: newReplies.slice(0, NEWS_SHOWN),
      news: {
        alerts: cameThrough.count,
        followers: newFollowers.length,
        clubs: newDiscussions.length + newCurrentPicks.length,
        recommended: newRecommendations.length,
        replies: newReplies.length,
        likes: likes.reduce((sum, liked) => sum + liked.newLikes, 0),
      },
      newLikes: likes.filter((liked) => liked.newLikes > 0).slice(0, NEWS_SHOWN),
    };
  }),

  wall: publicProcedure.query(({ ctx }) =>
    remembered("home:wall", 3600, async () => {
      const stored = await ctx.db
        .select(titleSummary)
        .from(media)
        .where(
          and(
            or(
              ...mediaTypes.map((type) =>
                and(
                  eq(media.provider, PROVIDER_FOR[type]),
                  eq(media.type, type),
                  inArray(
                    media.providerId,
                    WALL_TITLES.filter((title) => title.type === type).map(
                      (title) => title.providerId,
                    ),
                  ),
                ),
              ),
            ),
            isNotNull(media.posterUrl),
          ),
        );
      const found = new Map(stored.map((title) => [`${title.type}:${title.providerId}`, title]));
      return withPages(
        WALL_TITLES.flatMap((title) => found.get(`${title.type}:${title.providerId}`) ?? []),
      );
    }),
  ),
});
