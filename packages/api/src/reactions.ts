import { reactions } from "@yousiverse/db/schema";
import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

export type ReactionSubject = "reviewId" | "reviewReplyId" | "clubThreadId" | "clubReplyId";

/** How many liked and disliked one thing, and what the viewer chose. Never who. */
export function reactionsTo(subject: ReactionSubject, id: AnyPgColumn, viewerId: string) {
  const given = sql`${reactions[subject]} = ${id}`;
  return {
    likes: sql<number>`(select count(*)::int from ${reactions} where ${given} and ${reactions.liked})`,
    dislikes: sql<number>`(select count(*)::int from ${reactions} where ${given} and not ${reactions.liked})`,
    liked: sql<
      boolean | null
    >`(select ${reactions.liked} from ${reactions} where ${given} and ${reactions.userId} = ${viewerId})`,
  };
}
