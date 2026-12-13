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
  return `fields similar_games.name,similar_games.first_release_date,similar_games.cover.image_id,similar_games.genres.name; where id = ${providerId};`;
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

const SHELF_FIELDS = "name,first_release_date,cover.image_id,total_rating_count,genres.name";
const SHELF_SIZE = 20;
const DAY_SECONDS = 24 * 60 * 60;
/** How far back "new" reaches and how far ahead "coming soon" does, in days. */
const NEW_WITHIN_DAYS = 90;
const SOON_WITHIN_DAYS = 180;
/** A game needs this many ratings before its average says anything. */
const ACCLAIMED_RATINGS = 800;
/** Within one genre fewer games are widely rated, so fewer ratings are asked for. */
const ACCLAIMED_RATINGS_IN_GENRE = 300;

/**
 * Asks for one of Discover's shelves of games, perhaps of one genre (in IGDB's own word for
 * it): what is just out (the most rated of the last three months), what is coming (the most
 * awaited of the next six), or the best rated. `now` is in seconds, as IGDB counts time.
 */
export function shelfQuery(
  kind: "new" | "soon" | "acclaimed",
  now: number,
  genre?: string,
): string {
  const ofGenre = genre === undefined ? "" : ` & genres.name = ${quoted(genre)}`;
  const where = `where game_type = ${SEARCHABLE_GAME_TYPES}${ofGenre}`;
  const fields = `fields ${SHELF_FIELDS}`;
  switch (kind) {
    case "new":
      return `${fields}; ${where} & first_release_date > ${now - NEW_WITHIN_DAYS * DAY_SECONDS} & first_release_date <= ${now} & total_rating_count > 0; sort total_rating_count desc; limit ${SHELF_SIZE};`;
    case "soon":
      return `${fields}; ${where} & first_release_date > ${now} & first_release_date < ${now + SOON_WITHIN_DAYS * DAY_SECONDS} & hypes > 0; sort hypes desc; limit ${SHELF_SIZE};`;
    case "acclaimed":
      return `${fields}; ${where} & total_rating_count > ${genre === undefined ? ACCLAIMED_RATINGS : ACCLAIMED_RATINGS_IN_GENRE}; sort total_rating desc; limit ${SHELF_SIZE};`;
  }
}

/** Asks which games IGDB's own pages are visited most right now. Asked of `popularity_primitives`. */
export function mostVisitedQuery(): string {
  // Popularity type 1 is visits to a game's page on IGDB.
  return `fields game_id,value; where popularity_type = 1; sort value desc; limit ${SHELF_SIZE * 2};`;
}

/** Asks for these games, for a shelf. */
export function shelfGamesQuery(ids: number[]): string {
  return `fields ${SHELF_FIELDS}; where id = (${ids.join(",")}) & game_type = ${SEARCHABLE_GAME_TYPES}; limit ${ids.length};`;
}

/** Asks for the most rated games of one genre: what stands in for "trending" within a genre. */
export function mostRatedQuery(genre: string): string {
  return `fields ${SHELF_FIELDS}; where game_type = ${SEARCHABLE_GAME_TYPES} & genres.name = ${quoted(genre)} & total_rating_count > 0; sort total_rating_count desc; limit ${SHELF_SIZE};`;
}
