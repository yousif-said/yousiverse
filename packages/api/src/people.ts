import type { Database } from "@yousiverse/db";
import { clubs, profiles } from "@yousiverse/db/schema";
import { eq, sql } from "drizzle-orm";
import { DRAWN_PREFIX } from "./drawings";

export const shownName = sql<
  string | null
>`nullif(trim(concat(${profiles.firstName}, ' ', ${profiles.lastName})), '')`;

/** What a person is listed as, wherever they have a row, a card, or a profile of their own. */
export const listedName = sql<string>`coalesce(${shownName}, ${profiles.username})`;

export const shownPicture = sql<string | null>`case ${profiles.pictureKind}
  when 'drawn' then ${sql.raw(`'${DRAWN_PREFIX}'`)} || ${profiles.pictureDrawing}
  when 'upload' then ${profiles.pictureUrl}
  when 'poster' then (select "poster"."poster_url" from "media" as "poster" where "poster"."id" = ${profiles.pictureMediaId})
end`;

export const shownClubPicture = sql<string | null>`case ${clubs.pictureKind}
  when 'drawn' then ${sql.raw(`'${DRAWN_PREFIX}'`)} || ${clubs.pictureDrawing}
  when 'upload' then ${clubs.pictureUrl}
end`;

/** Who a notification says did something: the username, as everywhere in running text. */
export async function senderName(db: Database, userId: string): Promise<string> {
  const [sender] = await db
    .select({ username: profiles.username })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  return sender?.username ?? "A Yousiverse member";
}
