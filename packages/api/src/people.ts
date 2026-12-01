import { profiles } from "@yousiverse/db/schema";
import { sql } from "drizzle-orm";

/**
 * A person's name as others see it: their first and last name joined. Select it beside
 * `profiles.username` wherever a person is shown, so their mark can carry their initials. Null
 * when the query's join found no profile.
 */
export const shownName = sql<
  string | null
>`nullif(trim(concat(${profiles.firstName}, ' ', ${profiles.lastName})), '')`;
