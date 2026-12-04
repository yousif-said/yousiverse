import type { Database } from "@yousiverse/db";
import { blocks, follows, type Visibility } from "@yousiverse/db/schema";
import { and, count, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

/** Two people are friends when each follows the other. */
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

/** Whether either of two people has blocked the other. Neither then sees anything of the other's. */
export async function isBlockedBetween(db: Database, a: string, b: string): Promise<boolean> {
  if (a === b) return false;
  const [found] = await db
    .select({ id: blocks.id })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, a), eq(blocks.blockedId, b)),
        and(eq(blocks.blockerId, b), eq(blocks.blockedId, a)),
      ),
    )
    .limit(1);
  return found !== undefined;
}

/**
 * For a query across many people: true for a row whose owner and the viewer have not blocked
 * each other. Everyone is unblocked for a visitor who is not signed in.
 */
export function notBlocked(viewerId: string | undefined, owner: AnyPgColumn): SQL {
  if (!viewerId) return sql`true`;
  const viewer = sql`${viewerId}`;
  return sql`not exists (select 1 from ${blocks} where (${blocks.blockerId} = ${viewer} and ${blocks.blockedId} = ${owner}) or (${blocks.blockerId} = ${owner} and ${blocks.blockedId} = ${viewer}))`;
}

/**
 * What one known person's content a viewer may see, leaving out what is private: everything
 * public, plus what is for friends when the viewer is one, and nothing at all when either has
 * blocked the other. It is for a viewer who is not the owner: asked about their own content,
 * the owner gets what the public sees.
 */
export async function visibleFrom(
  db: Database,
  viewerId: string | undefined,
  ownerId: string,
  visibility: AnyPgColumn,
): Promise<SQL> {
  if (!viewerId) return inArray(visibility, ["public"]);
  // Both asked at once: one wait instead of two.
  const [blocked, friends] = await Promise.all([
    isBlockedBetween(db, viewerId, ownerId),
    areFriends(db, viewerId, ownerId),
  ]);
  if (blocked) return sql`false`;
  const levels: Visibility[] = friends ? ["public", "friends"] : ["public"];
  return inArray(visibility, levels);
}

/**
 * The same rule for a query across many owners: a row is visible when it is public, or when it
 * is for friends and its owner and the viewer follow each other, and never when either has
 * blocked the other. The query this is used in must not itself select from `follows` or `blocks`.
 */
export function visibleToOthers(
  viewerId: string | undefined,
  owner: AnyPgColumn,
  visibility: AnyPgColumn,
): SQL {
  const isPublic = eq(visibility, "public");
  if (!viewerId) return isPublic;
  const follow = (follower: SQL | AnyPgColumn, followed: SQL | AnyPgColumn) =>
    sql`exists (select 1 from ${follows} where ${follows.followerId} = ${follower} and ${follows.followedId} = ${followed})`;
  const viewer = sql`${viewerId}`;
  return sql`((${isPublic} or (${eq(visibility, "friends")} and ${follow(viewer, owner)} and ${follow(owner, viewer)})) and ${notBlocked(viewerId, owner)})`;
}
