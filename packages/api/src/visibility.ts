import type { Database } from "@yousiverse/db";
import {
  blocks,
  clubReplies,
  follows,
  libraryEntries,
  profiles,
  ratings,
  seasonRatings,
  seasons,
  type Visibility,
} from "@yousiverse/db/schema";
import { and, count, eq, inArray, isNotNull, or, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

export async function areFriends(db: Database, a: string, b: string): Promise<boolean> {
  if (a === b) return false;
  const [found] = await db
    .select({ count: count() })
    .from(follows)
    .where(
      or(
        and(eq(follows.followerId, a), eq(follows.followedId, b)),
        and(eq(follows.followerId, b), eq(follows.followedId, a)),
      ),
    );
  return found?.count === 2;
}

/** A suspended person's things are hidden from everyone else, as if each had blocked them. */
export function notSuspended(owner: AnyPgColumn): SQL {
  return sql`not exists (select 1 from ${profiles} as "suspended" where "suspended"."user_id" = ${owner} and "suspended"."suspended_at" is not null)`;
}

/** A reply in a club discussion is hidden with its writer, and with whoever wrote the message it is under. */
export const shownClubReply = sql`${notSuspended(clubReplies.authorId)} and not exists (select 1 from ${clubReplies} as "answered" inner join ${profiles} as "answered_writer" on "answered_writer"."user_id" = "answered"."author_id" where "answered"."id" = ${clubReplies.parentId} and "answered_writer"."suspended_at" is not null)`;

/** Whether `viewerId` is kept from `ownerId`'s things: by a block either way, or because the owner is suspended. */
export async function isBlockedBetween(
  db: Database,
  viewerId: string,
  ownerId: string,
): Promise<boolean> {
  if (viewerId === ownerId) return false;
  const [[blocked], [suspended]] = await Promise.all([
    db
      .select({ id: blocks.id })
      .from(blocks)
      .where(
        or(
          and(eq(blocks.blockerId, viewerId), eq(blocks.blockedId, ownerId)),
          and(eq(blocks.blockerId, ownerId), eq(blocks.blockedId, viewerId)),
        ),
      )
      .limit(1),
    db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(and(eq(profiles.userId, ownerId), isNotNull(profiles.suspendedAt))),
  ]);
  return blocked !== undefined || suspended !== undefined;
}

export function notBlocked(viewerId: string | undefined, owner: AnyPgColumn): SQL {
  if (!viewerId) return notSuspended(owner);
  const viewer = sql`${viewerId}`;
  return sql`${notSuspended(owner)} and not exists (select 1 from ${blocks} where (${blocks.blockerId} = ${viewer} and ${blocks.blockedId} = ${owner}) or (${blocks.blockerId} = ${owner} and ${blocks.blockedId} = ${viewer}))`;
}

export async function visibleFrom(
  db: Database,
  viewerId: string | undefined,
  ownerId: string,
  visibility: AnyPgColumn,
): Promise<SQL> {
  if (!viewerId) return inArray(visibility, ["public"]);
  const [blocked, friends] = await Promise.all([
    isBlockedBetween(db, viewerId, ownerId),
    areFriends(db, viewerId, ownerId),
  ]);
  if (blocked) return sql`false`;
  const levels: Visibility[] = friends ? ["public", "friends"] : ["public"];
  return inArray(visibility, levels);
}

export function visibleToOthers(
  viewerId: string | undefined,
  owner: AnyPgColumn,
  visibility: AnyPgColumn,
): SQL {
  const isPublic = eq(visibility, "public");
  if (!viewerId) return and(isPublic, notSuspended(owner)) as SQL;
  const follow = (follower: SQL | AnyPgColumn, followed: SQL | AnyPgColumn) =>
    sql`exists (select 1 from ${follows} where ${follows.followerId} = ${follower} and ${follows.followedId} = ${followed})`;
  const viewer = sql`${viewerId}`;
  return sql`((${isPublic} or (${eq(visibility, "friends")} and ${follow(viewer, owner)} and ${follow(owner, viewer)})) and ${notBlocked(viewerId, owner)})`;
}

/** A rating of a title its owner keeps private, or a suspended person's, is left out of every average and count. */
export function countsInAverage(table: typeof ratings | typeof seasonRatings): SQL {
  const rated =
    table === seasonRatings
      ? sql`(select ${seasons.mediaId} from ${seasons} where ${seasons.id} = ${seasonRatings.seasonId})`
      : sql`${ratings.mediaId}`;
  return sql`${notSuspended(table.userId)} and not exists (select 1 from ${libraryEntries} where ${libraryEntries.userId} = ${table.userId} and ${libraryEntries.mediaId} = ${rated} and ${libraryEntries.visibility} = 'private')`;
}
