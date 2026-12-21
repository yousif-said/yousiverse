import { profiles } from "@yousiverse/db/schema";
import { sql } from "drizzle-orm";
import { DRAWN_PREFIX } from "./drawings";

export const shownName = sql<
  string | null
>`nullif(trim(concat(${profiles.firstName}, ' ', ${profiles.lastName})), '')`;

export const shownPicture = sql<string | null>`case ${profiles.pictureKind}
  when 'drawn' then ${sql.raw(`'${DRAWN_PREFIX}'`)} || ${profiles.pictureDrawing}
  when 'upload' then ${profiles.pictureUrl}
  when 'poster' then (select "poster"."poster_url" from "media" as "poster" where "poster"."id" = ${profiles.pictureMediaId})
end`;
