import type { Database } from "@yousiverse/db";
import {
  alerts,
  episodes,
  episodeWatches,
  follows,
  hiddenSuggestions,
  libraryEntries,
  listItems,
  lists,
  media,
  profiles,
  ratings,
  reactions,
  reviewReplies,
  reviews,
  seasonRatings,
  seasons,
  titleRecommendations,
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

export async function exportOf(db: Database, userId: string) {
  const outOfTen = (quarterPoints: number | null) =>
    quarterPoints === null ? null : quarterPoints / 4;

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

  return {
    exportedAt: new Date(),
    profile: profile ?? null,
    library: library.map((entry) => ({ ...entry, rating: outOfTen(entry.rating) })),
    episodeRatings: episodeRatings.map((row) => ({ ...row, rating: outOfTen(row.rating) })),
    seasonRatings: seasonsRated.map((row) => ({ ...row, rating: outOfTen(row.rating) })),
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
  };
}
