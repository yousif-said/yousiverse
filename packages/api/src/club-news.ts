import type { Database } from "@yousiverse/db";
import {
  clubMembers,
  clubPicks,
  clubReplies,
  clubs,
  clubThreads,
  media,
  profiles,
} from "@yousiverse/db/schema";
import { and, count, desc, eq, gt, isNotNull, ne, sql } from "drizzle-orm";
import { shownClubPicture } from "./people";
import { titleSummary, withPages } from "./titles";
import { notSuspended } from "./visibility";

const RECENT_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_NEWS = 20;

async function seenAtOf(db: Database, userId: string): Promise<Date | null> {
  const [me] = await db
    .select({ seenAt: profiles.clubPostsSeenAt })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  return me?.seenAt ?? null;
}

const postsByOthers = (userId: string, after: Date) => sql<number>`(
  (case when ${clubThreads.authorId} is distinct from ${userId}
         and ${notSuspended(clubThreads.authorId)}
         and ${clubThreads.createdAt} > ${after.toISOString()}::timestamptz then 1 else 0 end)
  + (select count(*)::int from ${clubReplies}
      where ${clubReplies.threadId} = ${clubThreads.id}
        and ${clubReplies.authorId} is distinct from ${userId}
        and ${notSuspended(clubReplies.authorId)}
        and ${clubReplies.createdAt} > ${after.toISOString()}::timestamptz))`;

export async function findClubNews(db: Database, userId: string, now = new Date()) {
  const recent = new Date(now.getTime() - RECENT_MS);
  const seenAt = await seenAtOf(db, userId);
  const unseen = seenAt && seenAt > recent ? seenAt : recent;
  return db
    .select({
      id: clubThreads.id,
      title: clubThreads.title,
      activeAt: clubThreads.activeAt,
      newPosts: postsByOthers(userId, unseen),
      club: {
        id: clubs.id,
        name: clubs.name,
        mediaTypes: clubs.mediaTypes,
        picture: shownClubPicture,
      },
    })
    .from(clubThreads)
    .innerJoin(clubs, eq(clubs.id, clubThreads.clubId))
    .innerJoin(clubMembers, and(eq(clubMembers.clubId, clubs.id), eq(clubMembers.userId, userId)))
    .where(
      and(
        gt(clubThreads.activeAt, recent),
        notSuspended(clubThreads.authorId),
        gt(postsByOthers(userId, recent), 0),
      ),
    )
    .orderBy(desc(clubThreads.activeAt), desc(clubThreads.id))
    .limit(MAX_NEWS);
}

export async function findCurrentPickNews(db: Database, userId: string, now = new Date()) {
  const recent = new Date(now.getTime() - RECENT_MS);
  const [seenAt, found] = await Promise.all([
    seenAtOf(db, userId),
    db
      .select({
        club: { id: clubs.id, name: clubs.name },
        setAt: clubs.currentPickSetAt,
        ...titleSummary,
      })
      .from(clubs)
      .innerJoin(clubMembers, and(eq(clubMembers.clubId, clubs.id), eq(clubMembers.userId, userId)))
      .innerJoin(clubPicks, eq(clubPicks.id, clubs.currentPickId))
      .innerJoin(media, eq(media.id, clubPicks.mediaId))
      .where(
        and(
          ne(clubs.ownerId, userId),
          gt(clubs.currentPickSetAt, recent),
          sql`${media.type} = any(${clubs.mediaTypes})`,
        ),
      )
      .orderBy(desc(clubs.currentPickSetAt)),
  ]);
  return withPages(found).map((pick) => ({
    ...pick,
    isNew: !seenAt || (pick.setAt !== null && pick.setAt > seenAt),
  }));
}

export async function countClubNews(
  db: Database,
  userId: string,
  knownSeenAt?: Date | null,
  now = new Date(),
): Promise<number> {
  const recent = new Date(now.getTime() - RECENT_MS);
  const seenAt = knownSeenAt !== undefined ? knownSeenAt : await seenAtOf(db, userId);
  const unseen = seenAt && seenAt > recent ? seenAt : recent;
  const [[threads], [picks]] = await Promise.all([
    db
      .select({ count: count() })
      .from(clubThreads)
      .innerJoin(
        clubMembers,
        and(eq(clubMembers.clubId, clubThreads.clubId), eq(clubMembers.userId, userId)),
      )
      .where(
        and(
          gt(clubThreads.activeAt, unseen),
          notSuspended(clubThreads.authorId),
          gt(postsByOthers(userId, unseen), 0),
        ),
      ),
    db
      .select({ count: count() })
      .from(clubs)
      .innerJoin(clubMembers, and(eq(clubMembers.clubId, clubs.id), eq(clubMembers.userId, userId)))
      .innerJoin(clubPicks, eq(clubPicks.id, clubs.currentPickId))
      .innerJoin(media, eq(media.id, clubPicks.mediaId))
      .where(
        and(
          ne(clubs.ownerId, userId),
          gt(clubs.currentPickSetAt, unseen),
          isNotNull(media.providerId),
          sql`${media.type} = any(${clubs.mediaTypes})`,
        ),
      ),
  ]);
  return (threads?.count ?? 0) + (picks?.count ?? 0);
}

export async function markClubNewsSeen(db: Database, userId: string): Promise<void> {
  await db.update(profiles).set({ clubPostsSeenAt: new Date() }).where(eq(profiles.userId, userId));
}
