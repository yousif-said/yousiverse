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
import { and, desc, eq, gt, ne, sql } from "drizzle-orm";
import { titleSummary, withPages } from "./titles";

/** How far back the notifications page lists what other members posted. */
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_NEWS = 20;

/** When the person last looked at what their clubs posted. Null if they never have. */
async function seenAtOf(db: Database, userId: string): Promise<Date | null> {
  const [me] = await db
    .select({ seenAt: profiles.clubPostsSeenAt })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  return me?.seenAt ?? null;
}

/** How many posts in a discussion other people wrote after a moment: its opening and its replies. */
const postsByOthers = (userId: string, after: Date) => sql<number>`(
  (case when ${clubThreads.authorId} is distinct from ${userId}
         and ${clubThreads.createdAt} > ${after.toISOString()}::timestamptz then 1 else 0 end)
  + (select count(*)::int from ${clubReplies}
      where ${clubReplies.threadId} = ${clubThreads.id}
        and ${clubReplies.authorId} is distinct from ${userId}
        and ${clubReplies.createdAt} > ${after.toISOString()}::timestamptz))`;

/**
 * The discussions in the person's clubs that other members posted in lately, the most recently
 * active first. `newPosts` counts what was posted since the person last looked (`markClubNewsSeen`),
 * and never reaches back further than the page does. A member may read everything in their club,
 * so being one is the whole check.
 */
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
      club: { id: clubs.id, name: clubs.name },
    })
    .from(clubThreads)
    .innerJoin(clubs, eq(clubs.id, clubThreads.clubId))
    .innerJoin(clubMembers, and(eq(clubMembers.clubId, clubs.id), eq(clubMembers.userId, userId)))
    .where(and(gt(clubThreads.activeAt, recent), gt(postsByOthers(userId, recent), 0)))
    .orderBy(desc(clubThreads.activeAt), desc(clubThreads.id))
    .limit(MAX_NEWS);
}

/**
 * The picks the person's clubs moved on to lately: each club's current pick, where its admin
 * chose it in the last two weeks. `isNew` until the person looks at their club news. The admin
 * chose it, so their own clubs are left out.
 */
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

/** How many discussions and current picks hold something the person has not been shown. */
export async function countClubNews(db: Database, userId: string): Promise<number> {
  const [news, picks] = await Promise.all([
    findClubNews(db, userId),
    findCurrentPickNews(db, userId),
  ]);
  return (
    news.filter((thread) => thread.newPosts > 0).length + picks.filter((pick) => pick.isNew).length
  );
}

/** Records that the person has now been shown what their clubs posted. */
export async function markClubNewsSeen(db: Database, userId: string): Promise<void> {
  await db.update(profiles).set({ clubPostsSeenAt: new Date() }).where(eq(profiles.userId, userId));
}
