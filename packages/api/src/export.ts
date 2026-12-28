import type { Database } from "@yousiverse/db";
import {
  alerts,
  blocks,
  clubMembers,
  clubPicks,
  clubReplies,
  clubs,
  clubThreads,
  episodes,
  episodeWatches,
  follows,
  hiddenSuggestions,
  importItems,
  imports,
  libraryEntries,
  linkSuggestions,
  listItems,
  lists,
  media,
  profiles,
  ratings,
  reactions,
  reports,
  reviewReplies,
  reviews,
  seasonRanks,
  seasonRatings,
  seasons,
  streamingServices,
  titleRecommendations,
  userSubscriptions,
  users,
} from "@yousiverse/db/schema";
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { shownPicture } from "./people";

const titleFields = {
  type: media.type,
  title: media.title,
  year: media.releaseYear,
  provider: media.provider,
  providerId: media.providerId,
};

const episodeFields = { season: seasons.seasonNumber, episode: episodes.episodeNumber };

const outOfTen = (quarterPoints: number | null) =>
  quarterPoints === null ? null : quarterPoints / 4;

function exportClubs(db: Database, userId: string) {
  return Promise.all([
    db
      .select({
        name: clubs.name,
        access: clubs.access,
        role: sql<
          "admin" | "member"
        >`case when ${clubs.ownerId} = ${userId} then 'admin' else 'member' end`,
        joinedAt: clubMembers.createdAt,
      })
      .from(clubMembers)
      .innerJoin(clubs, eq(clubs.id, clubMembers.clubId))
      .where(eq(clubMembers.userId, userId))
      .orderBy(asc(clubMembers.createdAt)),
    db
      .select({ club: clubs.name, ...titleFields, pickedAt: clubPicks.createdAt })
      .from(clubPicks)
      .innerJoin(clubs, eq(clubs.id, clubPicks.clubId))
      .innerJoin(media, eq(media.id, clubPicks.mediaId))
      .where(eq(clubPicks.addedBy, userId))
      .orderBy(asc(clubPicks.createdAt)),
    db
      .select({
        club: clubs.name,
        title: clubThreads.title,
        body: clubThreads.body,
        startedAt: clubThreads.createdAt,
      })
      .from(clubThreads)
      .innerJoin(clubs, eq(clubs.id, clubThreads.clubId))
      .where(eq(clubThreads.authorId, userId))
      .orderBy(asc(clubThreads.createdAt)),
    db
      .select({
        club: clubs.name,
        discussion: clubThreads.title,
        body: clubReplies.body,
        writtenAt: clubReplies.createdAt,
      })
      .from(clubReplies)
      .innerJoin(clubThreads, eq(clubThreads.id, clubReplies.threadId))
      .innerJoin(clubs, eq(clubs.id, clubThreads.clubId))
      .where(eq(clubReplies.authorId, userId))
      .orderBy(asc(clubReplies.createdAt)),
  ]);
}

async function exportImports(db: Database, userId: string) {
  const [made, items] = await Promise.all([
    db.select().from(imports).where(eq(imports.userId, userId)).orderBy(asc(imports.createdAt)),
    db
      .select({ item: importItems })
      .from(importItems)
      .innerJoin(imports, eq(imports.id, importItems.importId))
      .where(eq(imports.userId, userId))
      .orderBy(asc(importItems.position)),
  ]);
  return made.map(({ id, source, visibility, createdAt }) => ({
    source,
    visibility,
    importedAt: createdAt,
    titles: items
      .filter(({ item }) => item.importId === id)
      .map(({ item }) => ({
        type: item.type,
        title: item.title,
        year: item.year,
        creator: item.creator,
        status: item.status,
        rating: outOfTen(item.rating),
        review: item.review,
        finishedOn: item.finishedOn,
        result: item.state,
      })),
  }));
}

function exportChoices(db: Database, userId: string) {
  return Promise.all([
    db
      .select({ service: streamingServices.name })
      .from(userSubscriptions)
      .innerJoin(streamingServices, eq(streamingServices.id, userSubscriptions.serviceId))
      .where(eq(userSubscriptions.userId, userId))
      .orderBy(asc(streamingServices.name)),
    db
      .select({ username: profiles.username })
      .from(blocks)
      .innerJoin(profiles, eq(profiles.userId, blocks.blockedId))
      .where(eq(blocks.blockerId, userId))
      .orderBy(asc(profiles.username)),
    db
      .select({ about: reports.subject, reason: reports.reason, reportedAt: reports.createdAt })
      .from(reports)
      .where(eq(reports.reporterId, userId))
      .orderBy(asc(reports.createdAt)),
    db
      .select({
        ...titleFields,
        linkedTo: linkSuggestions.targetTitle,
        linkedToType: linkSuggestions.targetType,
        connection: linkSuggestions.kind,
        state: linkSuggestions.state,
        suggestedAt: linkSuggestions.createdAt,
      })
      .from(linkSuggestions)
      .innerJoin(media, eq(media.id, linkSuggestions.mediaId))
      .where(eq(linkSuggestions.suggestedBy, userId))
      .orderBy(asc(linkSuggestions.createdAt)),
  ]);
}

export async function exportOf(db: Database, userId: string) {
  const [
    [profile],
    library,
    episodeRatings,
    watched,
    written,
    ownLists,
    following,
    followers,
    set,
    hidden,
    replies,
    recommendedByMe,
    recommendedToMe,
    reacted,
  ] = await Promise.all([
    db
      .select({
        username: profiles.username,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        picture: shownPicture,
        email: users.email,
        joinedAt: users.createdAt,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(eq(users.id, userId)),
    db
      .select({
        ...titleFields,
        status: libraryEntries.status,
        visibility: libraryEntries.visibility,
        rating: ratings.value,
        addedAt: libraryEntries.createdAt,
        finishedAt: libraryEntries.finishedAt,
        updatedAt: libraryEntries.updatedAt,
      })
      .from(libraryEntries)
      .innerJoin(media, eq(media.id, libraryEntries.mediaId))
      .leftJoin(
        ratings,
        and(
          eq(ratings.userId, libraryEntries.userId),
          eq(ratings.mediaId, libraryEntries.mediaId),
          isNull(ratings.episodeId),
        ),
      )
      .where(eq(libraryEntries.userId, userId))
      .orderBy(asc(media.title)),
    db
      .select({
        ...titleFields,
        ...episodeFields,
        rating: ratings.value,
        ratedAt: ratings.updatedAt,
      })
      .from(ratings)
      .innerJoin(media, eq(media.id, ratings.mediaId))
      .innerJoin(episodes, eq(episodes.id, ratings.episodeId))
      .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
      .where(and(eq(ratings.userId, userId), isNotNull(ratings.episodeId)))
      .orderBy(asc(media.title), asc(seasons.seasonNumber), asc(episodes.episodeNumber)),
    db
      .select({ ...titleFields, ...episodeFields, watchedAt: episodeWatches.createdAt })
      .from(episodeWatches)
      .innerJoin(episodes, eq(episodes.id, episodeWatches.episodeId))
      .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
      .innerJoin(media, eq(media.id, seasons.mediaId))
      .where(eq(episodeWatches.userId, userId))
      .orderBy(asc(media.title), asc(seasons.seasonNumber), asc(episodes.episodeNumber)),
    db
      .select({
        ...titleFields,
        ...episodeFields,
        body: reviews.body,
        spoiler: reviews.spoiler,
        visibility: reviews.visibility,
        writtenAt: reviews.createdAt,
      })
      .from(reviews)
      .innerJoin(media, eq(media.id, reviews.mediaId))
      .leftJoin(episodes, eq(episodes.id, reviews.episodeId))
      .leftJoin(seasons, eq(seasons.id, episodes.seasonId))
      .where(eq(reviews.userId, userId))
      .orderBy(asc(reviews.createdAt)),
    db
      .select({
        listId: lists.id,
        name: lists.name,
        description: lists.description,
        visibility: lists.visibility,
        madeAt: lists.createdAt,
        ...titleFields,
      })
      .from(lists)
      .leftJoin(listItems, eq(listItems.listId, lists.id))
      .leftJoin(media, eq(media.id, listItems.mediaId))
      .where(eq(lists.userId, userId))
      .orderBy(asc(lists.createdAt), asc(listItems.createdAt)),
    db
      .select({ username: profiles.username })
      .from(follows)
      .innerJoin(profiles, eq(profiles.userId, follows.followedId))
      .where(eq(follows.followerId, userId))
      .orderBy(asc(profiles.username)),
    db
      .select({ username: profiles.username })
      .from(follows)
      .innerJoin(profiles, eq(profiles.userId, follows.followerId))
      .where(eq(follows.followedId, userId))
      .orderBy(asc(profiles.username)),
    db
      .select({
        ...titleFields,
        kind: alerts.kind,
        targetCents: alerts.targetCents,
        setAt: alerts.createdAt,
        cameThroughAt: alerts.triggeredAt,
      })
      .from(alerts)
      .innerJoin(media, eq(media.id, alerts.mediaId))
      .where(eq(alerts.userId, userId))
      .orderBy(asc(alerts.createdAt)),
    db
      .select({
        type: hiddenSuggestions.type,
        title: hiddenSuggestions.title,
        year: hiddenSuggestions.releaseYear,
        providerId: hiddenSuggestions.providerId,
        hiddenAt: hiddenSuggestions.hiddenAt,
      })
      .from(hiddenSuggestions)
      .where(eq(hiddenSuggestions.userId, userId))
      .orderBy(asc(hiddenSuggestions.hiddenAt)),
    db
      .select({ ...titleFields, body: reviewReplies.body, writtenAt: reviewReplies.createdAt })
      .from(reviewReplies)
      .innerJoin(reviews, eq(reviews.id, reviewReplies.reviewId))
      .innerJoin(media, eq(media.id, reviews.mediaId))
      .where(eq(reviewReplies.userId, userId))
      .orderBy(asc(reviewReplies.createdAt)),
    db
      .select({
        ...titleFields,
        to: profiles.username,
        note: titleRecommendations.note,
        sentAt: titleRecommendations.createdAt,
      })
      .from(titleRecommendations)
      .innerJoin(media, eq(media.id, titleRecommendations.mediaId))
      .innerJoin(profiles, eq(profiles.userId, titleRecommendations.toId))
      .where(eq(titleRecommendations.fromId, userId))
      .orderBy(asc(titleRecommendations.createdAt)),
    db
      .select({
        ...titleFields,
        from: profiles.username,
        note: titleRecommendations.note,
        sentAt: titleRecommendations.createdAt,
        dismissedAt: titleRecommendations.dismissedAt,
      })
      .from(titleRecommendations)
      .innerJoin(media, eq(media.id, titleRecommendations.mediaId))
      .innerJoin(profiles, eq(profiles.userId, titleRecommendations.fromId))
      .where(eq(titleRecommendations.toId, userId))
      .orderBy(asc(titleRecommendations.createdAt)),
    db
      .select({
        on: sql<"review" | "reply" | "discussion" | "post">`case
          when ${reactions.reviewId} is not null then 'review'
          when ${reactions.reviewReplyId} is not null then 'reply'
          when ${reactions.clubThreadId} is not null then 'discussion'
          else 'post' end`,
        liked: reactions.liked,
        at: reactions.createdAt,
      })
      .from(reactions)
      .where(eq(reactions.userId, userId))
      .orderBy(asc(reactions.createdAt)),
  ]);

  const listsById = new Map<
    string,
    { name: string; description: string | null; visibility: string; madeAt: Date; titles: object[] }
  >();
  for (const { listId, name, description, visibility, madeAt, title, ...rest } of ownLists) {
    const list = listsById.get(listId) ?? { name, description, visibility, madeAt, titles: [] };
    if (title !== null) list.titles.push({ title, ...rest });
    listsById.set(listId, list);
  }

  const seasonsRated = await db
    .select({
      ...titleFields,
      season: seasons.seasonNumber,
      rating: seasonRatings.value,
      ratedAt: seasonRatings.updatedAt,
    })
    .from(seasonRatings)
    .innerJoin(seasons, eq(seasons.id, seasonRatings.seasonId))
    .innerJoin(media, eq(media.id, seasons.mediaId))
    .where(eq(seasonRatings.userId, userId))
    .orderBy(asc(media.title), asc(seasons.seasonNumber));

  const seasonsRanked = await db
    .select({
      ...titleFields,
      season: seasons.seasonNumber,
      place: sql<number>`${seasonRanks.position} + 1`,
    })
    .from(seasonRanks)
    .innerJoin(seasons, eq(seasons.id, seasonRanks.seasonId))
    .innerJoin(media, eq(media.id, seasons.mediaId))
    .where(eq(seasonRanks.userId, userId))
    .orderBy(asc(media.title), asc(media.id), asc(seasonRanks.position));

  const [
    [clubsJoined, picked, discussions, posts],
    imported,
    [subscriptions, blocked, reported, suggestedLinks],
  ] = await Promise.all([
    exportClubs(db, userId),
    exportImports(db, userId),
    exportChoices(db, userId),
  ]);

  return {
    exportedAt: new Date(),
    profile: profile ?? null,
    library: library.map((entry) => ({ ...entry, rating: outOfTen(entry.rating) })),
    episodeRatings: episodeRatings.map((row) => ({ ...row, rating: outOfTen(row.rating) })),
    seasonRatings: seasonsRated.map((row) => ({ ...row, rating: outOfTen(row.rating) })),
    seasonRankings: seasonsRanked,
    episodesWatched: watched,
    reviews: written,
    lists: [...listsById.values()],
    following: following.map((person) => person.username),
    followers: followers.map((person) => person.username),
    alerts: set,
    hiddenSuggestions: hidden,
    replies,
    recommendedToFriends: recommendedByMe,
    recommendedByFriends: recommendedToMe,
    likesAndDislikes: reacted,
    clubs: clubsJoined,
    clubPicks: picked,
    discussions,
    discussionPosts: posts,
    imports: imported,
    subscriptions: subscriptions.map(({ service }) => service),
    blocked: blocked.map(({ username }) => username),
    reports: reported,
    suggestedLinks,
  };
}
