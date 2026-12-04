import { profiles } from "@yousiverse/db/schema";
import { sql } from "drizzle-orm";
import { DRAWN_PREFIX } from "./drawings";

/**
 * A person's name as others see it: their first and last name joined. Select it beside
 * `profiles.username` wherever a person is shown, so their mark can carry their initials. Null
 * when the query's join found no profile.
 */
export const shownName = sql<
  string | null
>`nullif(trim(concat(${profiles.firstName}, ' ', ${profiles.lastName})), '')`;

/**
 * A person's picture as one piece of text, for `Avatar`: `drawn:<name>` for one of the app's
 * drawings, otherwise the address of the image (an upload, or a title's poster). Null for
 * initials, and when the query's join found no profile. Select it beside `shownName`. A picture
 * is public, like a username.
 */
export const shownPicture = sql<string | null>`case ${profiles.pictureKind}
  when 'drawn' then ${sql.raw(`'${DRAWN_PREFIX}'`)} || ${profiles.pictureDrawing}
  when 'upload' then ${profiles.pictureUrl}
  when 'poster' then (select "poster"."poster_url" from "media" as "poster" where "poster"."id" = ${profiles.pictureMediaId})
end`;
