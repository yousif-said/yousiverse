import { z } from "zod";

const image = z.object({ image_id: z.string() });
const named = z.object({ name: z.string() });
/** One release of a game: a platform in a region ("north_america", "worldwide"), maybe early access. */
const releaseDate = z.object({
  date: z.number().optional(),
  release_region: z.object({ region: z.string() }).optional(),
  status: named.optional(),
});

export const tokenResponse = z.object({
  access_token: z.string().min(1),
  expires_in: z.number(),
});

export const searchResponse = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    first_release_date: z.number().optional(),
    cover: image.optional(),
    // How many people and critics rated it: the best sign IGDB gives of how well known it is.
    total_rating_count: z.number().optional(),
    // Nicknames and names in other languages: "BotW", "Witcher III".
    alternative_names: z.array(z.object({ name: z.string() })).default([]),
  }),
);

/** A game as a shelf lists it. */
export const shelfResponse = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    first_release_date: z.number().optional(),
    cover: image.optional(),
    total_rating_count: z.number().optional(),
    genres: z.array(named).default([]),
  }),
);

export const mostVisitedResponse = z.array(z.object({ game_id: z.number(), value: z.number() }));

export const gamesResponse = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    summary: z.string().optional(),
    first_release_date: z.number().optional(),
    cover: image.optional(),
    artworks: z.array(image).default([]),
    genres: z.array(named).default([]),
    platforms: z.array(named).default([]),
    involved_companies: z
      .array(z.object({ company: named, developer: z.boolean(), publisher: z.boolean() }))
      .default([]),
    // The same game's id on other sites. Source 1 is Steam.
    external_games: z
      .array(z.object({ uid: z.string().optional(), external_game_source: z.number().optional() }))
      .default([]),
    release_dates: z.array(releaseDate).default([]),
  }),
);
export type GameReleaseDate = z.infer<typeof releaseDate>;

export const steamGamesResponse = z.array(
  z.object({
    uid: z.string(),
    // Missing when the listing points at a game IGDB has since removed.
    game: z
      .object({
        id: z.number(),
        name: z.string(),
        first_release_date: z.number().optional(),
        cover: image.optional(),
        game_type: z.number().optional(),
      })
      .optional(),
  }),
);

export const similarGamesResponse = z.array(
  z.object({
    similar_games: z
      .array(
        z.object({
          id: z.number(),
          // Missing when the similar game has since been removed from IGDB.
          name: z.string().optional(),
          first_release_date: z.number().optional(),
          cover: image.optional(),
          genres: z.array(named).default([]),
        }),
      )
      .default([]),
  }),
);

export const slugResponse = z.array(z.object({ slug: z.string().optional() }));

export const gamesBySlugResponse = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    slug: z.string(),
    first_release_date: z.number().optional(),
    cover: image.optional(),
  }),
);
