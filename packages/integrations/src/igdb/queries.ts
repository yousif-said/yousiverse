/** IGDB is queried with its own text language (Apicalypse), sent as the request body. */

// Main games, remakes, remasters, expanded games, and ports. Leaves out DLC, bundles, and mods.
const SEARCHABLE_GAME_TYPES = "(0,8,9,10,11)";

const FOUND_FIELDS =
  "name,first_release_date,cover.image_id,total_rating_count,alternative_names.name";

/** IGDB's own text is quoted; a quote or a backslash typed into it is escaped. */
const quoted = (text: string) => `"${text.replace(/[\\"]/g, "\\$&")}"`;

export function searchQuery(query: string): string {
  return `search ${quoted(query)}; fields ${FOUND_FIELDS}; where game_type = ${SEARCHABLE_GAME_TYPES}; limit 20;`;
}

/**
 * Asks for the games whose name holds this text, the best known first. IGDB's search matches
 * whole words only, so this is how the start of a word, or of a name, is looked for.
 */
export function namesHoldingQuery(text: string): string {
  return `fields ${FOUND_FIELDS}; where game_type = ${SEARCHABLE_GAME_TYPES} & name ~ *${quoted(text)}*; sort total_rating_count desc; limit 20;`;
}

export function gameQuery(providerId: string): string {
  if (!/^\d+$/.test(providerId)) throw new Error(`Not an IGDB game id: ${providerId}`);
  return `fields name,summary,first_release_date,cover.image_id,artworks.image_id,genres.name,platforms.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,external_games.uid,external_games.external_game_source,release_dates.date,release_dates.release_region.region,release_dates.status.name; where id = ${providerId};`;
}

/** Looks games up by their Steam ids. Asked of IGDB's `external_games`, not `games`. */
export function steamGamesQuery(steamAppIds: string[]): string {
  const ids = steamAppIds.filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) throw new Error("No Steam ids to look up.");
  const list = ids.map((id) => `"${id}"`).join(",");
  return `fields uid,game.name,game.first_release_date,game.cover.image_id,game.game_type; where external_game_source = 1 & uid = (${list}); limit 500;`;
}

/** Asks for the games IGDB lists as similar to one game. */
export function similarGamesQuery(providerId: string): string {
  if (!/^\d+$/.test(providerId)) throw new Error(`Not an IGDB game id: ${providerId}`);
  return `fields similar_games.name,similar_games.first_release_date,similar_games.cover.image_id; where id = ${providerId};`;
}

/** Asks for the name IGDB uses for a game in its own addresses. */
export function slugQuery(providerId: string): string {
  if (!/^\d+$/.test(providerId)) throw new Error(`Not an IGDB game id: ${providerId}`);
  return `fields slug; where id = ${providerId};`;
}

/** Looks games up by the names IGDB uses in its own addresses. */
export function gamesBySlugQuery(slugs: string[]): string {
  const valid = slugs.filter((slug) => /^[a-z0-9-]+$/.test(slug));
  if (valid.length === 0) throw new Error("No IGDB slugs to look up.");
  const list = valid.map((slug) => `"${slug}"`).join(",");
  return `fields name,slug,first_release_date,cover.image_id; where slug = (${list}); limit 500;`;
}
