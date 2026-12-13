import type { CatalogGame, CatalogSearchResult, ShelfKind } from "../catalog";
import { env } from "../env";
import { ProviderError } from "../errors";
import { requestJson } from "../http";
import {
  gameQuery,
  gamesBySlugQuery,
  mostRatedQuery,
  mostVisitedQuery,
  namesHoldingQuery,
  searchQuery,
  shelfGamesQuery,
  shelfQuery,
  similarGamesQuery,
  slugQuery,
  steamGamesQuery,
} from "./queries";
import {
  type GameReleaseDate,
  gamesBySlugResponse,
  gamesResponse,
  mostVisitedResponse,
  searchResponse,
  shelfResponse,
  similarGamesResponse,
  slugResponse,
  steamGamesResponse,
  tokenResponse,
} from "./schemas";

const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const GAMES_URL = "https://api.igdb.com/v4/games";
const EXTERNAL_GAMES_URL = "https://api.igdb.com/v4/external_games";
const POPULARITY_URL = "https://api.igdb.com/v4/popularity_primitives";
const MAIN_GAME = 0;
const IMAGE_URL = "https://images.igdb.com/igdb/image/upload";
const TOKEN_EXPIRY_MARGIN_MS = 60_000;
const STEAM_SOURCE = 1;

type ImageSize = "cover_big" | "cover_big_2x" | "1080p";

function imageUrl(image: { image_id: string } | undefined, size: ImageSize): string | null {
  return image ? `${IMAGE_URL}/t_${size}/${image.image_id}.jpg` : null;
}

/** IGDB dates are Unix timestamps in seconds, for midnight UTC of the day, so read in UTC. */
function isoDate(timestamp: number | undefined): string | null {
  return timestamp === undefined ? null : new Date(timestamp * 1000).toISOString().slice(0, 10);
}

function yearOf(date: string | null): number | null {
  return date ? Number(date.slice(0, 4)) : null;
}

// IGDB accepts a Twitch app token, which lasts about two months. Keep it for the life of the
// process instead of requesting one per call.
let cachedToken: { value: string; expiresAt: number } | undefined;

async function accessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - TOKEN_EXPIRY_MARGIN_MS) {
    return cachedToken.value;
  }
  // Credentials go in the body, not the query string, so they never appear in a URL.
  const token = await requestJson("igdb", new URL(TOKEN_URL), tokenResponse, {
    method: "POST",
    body: new URLSearchParams({
      client_id: env.IGDB_CLIENT_ID,
      client_secret: env.IGDB_CLIENT_SECRET,
      grant_type: "client_credentials",
    }),
  });
  cachedToken = { value: token.access_token, expiresAt: Date.now() + token.expires_in * 1000 };
  return cachedToken.value;
}

async function queryGames<Schema extends Parameters<typeof requestJson>[2]>(
  query: string,
  schema: Schema,
  url = GAMES_URL,
) {
  return requestJson("igdb", new URL(url), schema, {
    method: "POST",
    body: query,
    headers: { "Client-ID": env.IGDB_CLIENT_ID, Authorization: `Bearer ${await accessToken()}` },
  });
}

async function found(query: string): Promise<CatalogSearchResult[]> {
  const games = await queryGames(query, searchResponse);

  return games.map((game) => ({
    type: "game",
    providerId: String(game.id),
    title: game.name,
    releaseYear: yearOf(isoDate(game.first_release_date)),
    posterUrl: imageUrl(game.cover, "cover_big"),
    backdropUrl: null,
    otherNames: game.alternative_names.map((other) => other.name),
    popularity: game.total_rating_count ?? 0,
  }));
}

export async function search(query: string): Promise<CatalogSearchResult[]> {
  return found(searchQuery(query));
}

/** The games whose name holds this text, the best known first. */
export async function searchNames(text: string): Promise<CatalogSearchResult[]> {
  return found(namesHoldingQuery(text));
}

/**
 * Finds the games with these Steam ids, in one request. A Steam id that IGDB lists under
 * several entries (the game and a bundle holding it) is matched to the game itself.
 */
export async function findBySteamIds(
  steamAppIds: string[],
): Promise<Map<string, CatalogSearchResult>> {
  const found = new Map<string, CatalogSearchResult>();
  const ids = steamAppIds.filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) return found;

  const listings = await queryGames(steamGamesQuery(ids), steamGamesResponse, EXTERNAL_GAMES_URL);
  // Main games first, so they are the ones kept.
  listings.sort(
    (a, b) => Number(b.game?.game_type === MAIN_GAME) - Number(a.game?.game_type === MAIN_GAME),
  );
  for (const { uid, game } of listings) {
    if (!game || found.has(uid)) continue;
    found.set(uid, {
      type: "game",
      providerId: String(game.id),
      title: game.name,
      releaseYear: yearOf(isoDate(game.first_release_date)),
      posterUrl: imageUrl(game.cover, "cover_big"),
      backdropUrl: null,
    });
  }
  return found;
}

/** The games IGDB lists as similar to this one. Empty for a game IGDB does not know. */
export async function getSimilar(providerId: string): Promise<CatalogSearchResult[]> {
  const [game] = await queryGames(similarGamesQuery(providerId), similarGamesResponse);
  return (game?.similar_games ?? []).flatMap((similar) =>
    similar.name
      ? {
          type: "game" as const,
          providerId: String(similar.id),
          title: similar.name,
          releaseYear: yearOf(isoDate(similar.first_release_date)),
          posterUrl: imageUrl(similar.cover, "cover_big"),
          backdropUrl: null,
          genres: similar.genres.map((genre) => genre.name),
        }
      : [],
  );
}

/**
 * One of Discover's shelves of games, perhaps of one genre (in IGDB's own word for it).
 * "Trending" is what IGDB's own pages are visited for most, which takes two requests: the
 * ranking, then the games; within a genre the most rated stand in for it.
 */
export async function getShelf(
  kind: ShelfKind,
  { now, genre }: { now: Date; genre?: string },
): Promise<CatalogSearchResult[]> {
  const games =
    kind !== "trending"
      ? await queryGames(shelfQuery(kind, Math.floor(now.getTime() / 1000), genre), shelfResponse)
      : genre !== undefined
        ? await queryGames(mostRatedQuery(genre), shelfResponse)
        : await mostVisited();

  return games.map((game) => {
    const releaseDate = isoDate(game.first_release_date);
    return {
      type: "game",
      providerId: String(game.id),
      title: game.name,
      releaseYear: yearOf(releaseDate),
      releaseDate,
      posterUrl: imageUrl(game.cover, "cover_big"),
      backdropUrl: null,
      genres: game.genres.map((genre) => genre.name),
      popularity: game.total_rating_count ?? 0,
    };
  });
}

async function mostVisited() {
  const ranking = await queryGames(mostVisitedQuery(), mostVisitedResponse, POPULARITY_URL);
  if (ranking.length === 0) return [];
  const ids = ranking.map((entry) => entry.game_id);
  const games = await queryGames(shelfGamesQuery(ids), shelfResponse);
  // The games come back in no order; the ranking's is the one wanted. A DLC or a bundle in
  // the ranking is not among the games and drops out.
  const placeOf = new Map(ids.map((id, place) => [id, place]));
  return games.sort((a, b) => (placeOf.get(a.id) ?? 0) - (placeOf.get(b.id) ?? 0)).slice(0, 20);
}

/** The name IGDB uses for a game in its own addresses. Null when there is no such game. */
export async function getSlug(providerId: string): Promise<string | null> {
  const [game] = await queryGames(slugQuery(providerId), slugResponse);
  return game?.slug ?? null;
}

/** Finds the games with these IGDB slugs, in one request. */
export async function findBySlugs(slugs: string[]): Promise<Map<string, CatalogSearchResult>> {
  const found = new Map<string, CatalogSearchResult>();
  const valid = slugs.filter((slug) => /^[a-z0-9-]+$/.test(slug));
  if (valid.length === 0) return found;

  for (const game of await queryGames(gamesBySlugQuery(valid), gamesBySlugResponse)) {
    found.set(game.slug, {
      type: "game",
      providerId: String(game.id),
      title: game.name,
      releaseYear: yearOf(isoDate(game.first_release_date)),
      posterUrl: imageUrl(game.cover, "cover_big"),
      backdropUrl: null,
    });
  }
  return found;
}

/** Regions whose releases reach the US. */
const US_REGIONS = new Set(["north_america", "worldwide"]);

/**
 * The day a game comes out in the US: its earliest full release in North America or worldwide,
 * on any platform. Without one, IGDB's first release date, which may be another region's.
 * Early access does not count, as it does not for IGDB's own first release date.
 */
export function usReleaseDate(
  firstReleaseDate: number | undefined,
  releases: GameReleaseDate[],
): string | null {
  const usDates = releases.flatMap((release) =>
    release.date !== undefined &&
    US_REGIONS.has(release.release_region?.region ?? "") &&
    (release.status === undefined || release.status.name === "Full Release")
      ? release.date
      : [],
  );
  return isoDate(usDates.length > 0 ? Math.min(...usDates) : firstReleaseDate);
}

export async function getGame(providerId: string): Promise<CatalogGame> {
  const [game] = await queryGames(gameQuery(providerId), gamesResponse);
  // IGDB answers an unknown id with an empty list rather than a 404.
  if (!game) throw new ProviderError("igdb", "not_found", `no game with id ${providerId}`);

  const releaseDate = usReleaseDate(game.first_release_date, game.release_dates);
  const companies = (role: "developer" | "publisher") =>
    game.involved_companies.filter((involved) => involved[role]).map(({ company }) => company.name);

  // A game can be on Steam more than once (demos, later editions). The original has the lowest id.
  const steamAppIds = game.external_games
    .filter((external) => external.external_game_source === STEAM_SOURCE)
    .flatMap((external) =>
      external.uid && /^\d+$/.test(external.uid) ? Number(external.uid) : [],
    );

  return {
    providerId: String(game.id),
    title: game.name,
    overview: game.summary?.trim() || null,
    releaseDate,
    // The year it first came out anywhere, as search results give it.
    releaseYear: yearOf(isoDate(game.first_release_date)),
    posterUrl: imageUrl(game.cover, "cover_big_2x"),
    backdropUrl: imageUrl(game.artworks[0], "1080p"),
    genres: game.genres.map((genre) => genre.name),
    platforms: game.platforms.map((platform) => platform.name),
    developers: companies("developer"),
    publishers: companies("publisher"),
    steamAppId: steamAppIds.length > 0 ? String(Math.min(...steamAppIds)) : null,
  };
}
