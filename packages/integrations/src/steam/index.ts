import { z } from "zod";
import { env } from "../env";
import { requestJson } from "../http";

const API_URL = "https://api.steampowered.com";

const VANITY_FOUND = 1;

const NOT_FOUND_STATUSES = [400];

const vanityResponse = z.object({
  response: z.object({ success: z.number(), steamid: z.string().optional() }),
});

const ownedGamesResponse = z.object({
  response: z.object({
    games: z
      .array(
        z.object({
          appid: z.number(),
          name: z.string().optional(),
          playtime_forever: z.number().default(0),
        }),
      )
      .optional(),
  }),
});

function endpoint(path: string, params: Record<string, string>): URL {
  const url = new URL(`${API_URL}${path}`);
  url.search = new URLSearchParams({ ...params, key: env.STEAM_API_KEY }).toString();
  return url;
}

const STEAM_ID = /^7656119\d{10}$/;

export async function resolveSteamId(profile: string): Promise<string | null> {
  const text = profile.trim().replace(/\/+$/, "");
  const fromAddress = /steamcommunity\.com\/(profiles|id)\/([^/?#]+)/i.exec(text);
  const name = fromAddress ? (fromAddress[2] ?? "") : text;
  if (STEAM_ID.test(name)) return name;
  if (fromAddress?.[1]?.toLowerCase() === "profiles" || !/^[\w-]{2,64}$/.test(name)) return null;

  const { response } = await requestJson(
    "steam",
    endpoint("/ISteamUser/ResolveVanityURL/v1/", { vanityurl: name }),
    vanityResponse,
  );
  return response.success === VANITY_FOUND && response.steamid ? response.steamid : null;
}

export type OwnedGame = { appId: string; name: string; playtimeMinutes: number };

export async function getOwnedGames(steamId: string): Promise<OwnedGame[] | null> {
  const { response } = await requestJson(
    "steam",
    endpoint("/IPlayerService/GetOwnedGames/v1/", {
      steamid: steamId,
      include_appinfo: "1",
      include_played_free_games: "1",
    }),
    ownedGamesResponse,
    undefined,
    { notFoundStatuses: NOT_FOUND_STATUSES },
  );
  if (!response.games) return null;
  return response.games.flatMap((game) =>
    game.name
      ? { appId: String(game.appid), name: game.name, playtimeMinutes: game.playtime_forever }
      : [],
  );
}
