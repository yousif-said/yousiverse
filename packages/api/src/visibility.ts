import type { Database } from "@yousiverse/db";
import { blocks, follows, type Visibility } from "@yousiverse/db/schema";
import { and, count, eq, inArray, or, type SQL, sql } from "drizzle-orm";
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

export function notBlocked(viewerId: string | undefined, owner: AnyPgColumn): SQL {
  if (!viewerId) return sql`true`;
  const viewer = sql`${viewerId}`;
  return sql`not exists (select 1 from ${blocks} where (${blocks.blockerId} = ${viewer} and ${blocks.blockedId} = ${owner}) or (${blocks.blockerId} = ${owner} and ${blocks.blockedId} = ${viewer}))`;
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
  if (!viewerId) return isPublic;
  const follow = (follower: SQL | AnyPgColumn, followed: SQL | AnyPgColumn) =>
    sql`exists (select 1 from ${follows} where ${follows.followerId} = ${follower} and ${follows.followedId} = ${followed})`;
  const viewer = sql`${viewerId}`;
  return sql`((${isPublic} or (${eq(visibility, "friends")} and ${follow(viewer, owner)} and ${follow(owner, viewer)})) and ${notBlocked(viewerId, owner)})`;
}
