import { z } from "zod";
import { env } from "../env";
import { requestJson } from "../http";

const API_URL = "https://api.trakt.tv";

const PAGE_SIZE = 250;

const MAX_PAGES = 60;

const title = z.object({
  title: z.string().nullish(),
  year: z.number().nullish(),
  aired_episodes: z.number().optional(),
  ids: z.object({
    trakt: z.number(),
    tmdb: z.number().nullish(),
    imdb: z.string().nullish(),
  }),
});

const listItem = z.object({
  movie: title.optional(),
  show: title.optional(),
  plays: z.number().optional(),
  rating: z.number().optional(),
});
const listResponse = z.array(listItem);

const profileResponse = z.object({ username: z.string(), private: z.boolean().default(false) });

function request<Schema extends Parameters<typeof requestJson>[2]>(
  path: string,
  schema: Schema,
  params: Record<string, string> = {},
) {
  const url = new URL(`${API_URL}${path}`);
  url.search = new URLSearchParams(params).toString();
  return requestJson("trakt", url, schema, {
    headers: {
      "Content-Type": "application/json",

      "User-Agent": "Yousiverse/1.0",
      "trakt-api-key": env.TRAKT_CLIENT_ID,
      "trakt-api-version": "2",
    },
  });
}

export function traktUsername(profile: string): string | null {
  const text = profile.trim().replace(/\/+$/, "");
  const fromAddress = /trakt\.tv\/users\/([^/?#]+)/i.exec(text);
  const name = fromAddress ? (fromAddress[1] ?? "") : text.replace(/^@/, "");
  return /^[\w.-]{1,60}$/.test(name) ? name.toLowerCase() : null;
}

export async function getTraktProfile(username: string): Promise<{ private: boolean }> {
  const profile = await request(`/users/${encodeURIComponent(username)}`, profileResponse);
  return { private: profile.private };
}

export type TraktTitle = {
  type: "movie" | "tv";

  traktId: number;
  title: string;
  year: number | null;
  tmdbId: string | null;
  imdbId: string | null;

  plays: number | null;

  airedEpisodes: number | null;

  rating: number | null;
};

async function readList(username: string, list: string): Promise<TraktTitle[]> {
  const titles: TraktTitle[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const items = await request(`/users/${encodeURIComponent(username)}/${list}`, listResponse, {
      page: String(page),
      limit: String(PAGE_SIZE),

      extended: "noseasons",
    });
    if (items.length === 0) break;

    for (const item of items) {
      const [type, found] = item.movie
        ? (["movie", item.movie] as const)
        : (["tv", item.show] as const);
      if (!found?.title) continue;
      titles.push({
        type,
        traktId: found.ids.trakt,
        title: found.title,
        year: found.year ?? null,
        tmdbId: found.ids.tmdb ? String(found.ids.tmdb) : null,
        imdbId: found.ids.imdb ?? null,
        plays: item.plays ?? null,
        airedEpisodes: found.aired_episodes ?? null,
        rating: item.rating ?? null,
      });
    }
    if (items.length < PAGE_SIZE) break;
  }
  return titles;
}

export async function getTraktHistory(username: string) {
  const watched = [
    ...(await readList(username, "watched/movies")),
    ...(await readList(username, "watched/shows")),
  ];
  const rated = [
    ...(await readList(username, "ratings/movies")),
    ...(await readList(username, "ratings/shows")),
  ];
  const watchlist = [
    ...(await readList(username, "watchlist/movies")),
    ...(await readList(username, "watchlist/shows")),
  ];
  return { watched, rated, watchlist };
}
