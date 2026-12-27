const SEARCHABLE_GAME_TYPES = "(0,8,9,10,11)";

const FOUND_FIELDS =
  "name,first_release_date,cover.image_id,total_rating_count,alternative_names.name";

const quoted = (text: string) => `"${text.replace(/[\\"]/g, "\\$&")}"`;

export const FOUND_AT_ONCE = 20;

export function searchQuery(query: string, page = 1): string {
  const offset = page > 1 ? ` offset ${(page - 1) * FOUND_AT_ONCE};` : "";
  return `search ${quoted(query)}; fields ${FOUND_FIELDS}; where game_type = ${SEARCHABLE_GAME_TYPES}; limit ${FOUND_AT_ONCE};${offset}`;
}

export function namesHoldingQuery(text: string): string {
  return `fields ${FOUND_FIELDS}; where game_type = ${SEARCHABLE_GAME_TYPES} & name ~ *${quoted(text)}*; sort total_rating_count desc; limit 20;`;
}

export function gameQuery(providerId: string): string {
  if (!/^\d+$/.test(providerId)) throw new Error(`Not an IGDB game id: ${providerId}`);
  return `fields name,summary,first_release_date,cover.image_id,artworks.image_id,genres.name,platforms.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,external_games.uid,external_games.external_game_source,release_dates.date,release_dates.release_region.region,release_dates.status.name; where id = ${providerId};`;
}

export function steamGamesQuery(steamAppIds: string[]): string {
  const ids = steamAppIds.filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) throw new Error("No Steam ids to look up.");
  const list = ids.map((id) => `"${id}"`).join(",");
  return `fields uid,game.name,game.first_release_date,game.cover.image_id,game.game_type; where external_game_source = 1 & uid = (${list}); limit 500;`;
}

export function similarGamesQuery(providerId: string): string {
  if (!/^\d+$/.test(providerId)) throw new Error(`Not an IGDB game id: ${providerId}`);
  return `fields similar_games.name,similar_games.first_release_date,similar_games.cover.image_id,similar_games.genres.name; where id = ${providerId};`;
}

export function slugQuery(providerId: string): string {
  if (!/^\d+$/.test(providerId)) throw new Error(`Not an IGDB game id: ${providerId}`);
  return `fields slug; where id = ${providerId};`;
}

export function gamesBySlugQuery(slugs: string[]): string {
  const valid = slugs.filter((slug) => /^[a-z0-9-]+$/.test(slug));
  if (valid.length === 0) throw new Error("No IGDB slugs to look up.");
  const list = valid.map((slug) => `"${slug}"`).join(",");
  return `fields name,slug,first_release_date,cover.image_id; where slug = (${list}); limit 500;`;
}

const SHELF_FIELDS = "name,first_release_date,cover.image_id,total_rating_count,genres.name";
const SHELF_SIZE = 20;
const further = (page: number, size = SHELF_SIZE) =>
  page > 1 ? ` offset ${(page - 1) * size};` : "";
const DAY_SECONDS = 24 * 60 * 60;
const NEW_WITHIN_DAYS = 90;
const SOON_WITHIN_DAYS = 180;
const ACCLAIMED_RATINGS = 800;
const ACCLAIMED_RATINGS_IN_GENRE = 300;

export function shelfQuery(
  kind: "new" | "soon" | "acclaimed",
  now: number,
  genre?: string,
  page = 1,
): string {
  const ofGenre = genre === undefined ? "" : ` & genres.name = ${quoted(genre)}`;
  const where = `where game_type = ${SEARCHABLE_GAME_TYPES}${ofGenre}`;
  const fields = `fields ${SHELF_FIELDS}`;
  switch (kind) {
    case "new":
      return `${fields}; ${where} & first_release_date > ${now - NEW_WITHIN_DAYS * DAY_SECONDS} & first_release_date <= ${now} & total_rating_count > 0; sort total_rating_count desc; limit ${SHELF_SIZE};${further(page)}`;
    case "soon":
      return `${fields}; ${where} & first_release_date > ${now} & first_release_date < ${now + SOON_WITHIN_DAYS * DAY_SECONDS} & hypes > 0; sort hypes desc; limit ${SHELF_SIZE};${further(page)}`;
    case "acclaimed":
      return `${fields}; ${where} & total_rating_count > ${genre === undefined ? ACCLAIMED_RATINGS : ACCLAIMED_RATINGS_IN_GENRE}; sort total_rating desc; limit ${SHELF_SIZE};${further(page)}`;
  }
}

export function mostVisitedQuery(page = 1): string {
  return `fields game_id,value; where popularity_type = 1; sort value desc; limit ${SHELF_SIZE * 2};${further(page, SHELF_SIZE * 2)}`;
}

export function shelfGamesQuery(ids: number[]): string {
  return `fields ${SHELF_FIELDS}; where id = (${ids.join(",")}) & game_type = ${SEARCHABLE_GAME_TYPES}; limit ${ids.length};`;
}

export function mostRatedQuery(genre: string, page = 1): string {
  return `fields ${SHELF_FIELDS}; where game_type = ${SEARCHABLE_GAME_TYPES} & genres.name = ${quoted(genre)} & total_rating_count > 0; sort total_rating_count desc; limit ${SHELF_SIZE};${further(page)}`;
}
