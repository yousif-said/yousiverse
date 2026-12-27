import { z } from "zod";

const text = z
  .string()
  .nullish()
  .transform((value) => value?.trim() || null);
const isoDate = text.transform((value) =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null,
);
const imagePath = z.string().nullish();
const genres = z.array(z.object({ name: z.string() })).default([]);

export const searchResponse = z.object({
  total_pages: z.number().default(1),
  results: z.array(
    z.object({
      id: z.number(),
      media_type: z.string(),
      title: text,
      name: text,
      original_title: text,
      original_name: text,
      release_date: isoDate,
      first_air_date: isoDate,
      poster_path: imagePath,
      backdrop_path: imagePath,
      vote_count: z.number().nullish(),
      popularity: z.number().nullish(),
      known_for_department: text,
      profile_path: imagePath,
      known_for: z.array(z.object({ title: text, name: text })).default([]),
    }),
  ),
});

const credit = z.object({
  id: z.number(),
  media_type: z.string(),
  title: text,
  name: text,
  release_date: isoDate,
  first_air_date: isoDate,
  poster_path: imagePath,
  backdrop_path: imagePath,
  vote_count: z.number().nullish(),
  character: text,
  job: text,
});

export const personResponse = z.object({
  id: z.number(),
  name: z.string(),
  known_for_department: text,
  profile_path: imagePath,
  combined_credits: z.object({
    cast: z.array(credit).default([]),
    crew: z.array(credit).default([]),
  }),
});

const releaseDates = z.object({
  results: z
    .array(
      z.object({
        iso_3166_1: z.string(),
        release_dates: z.array(z.object({ release_date: z.string(), type: z.number() })),
      }),
    )
    .default([]),
});
export type MovieReleaseDates = z.infer<typeof releaseDates>;

const maker = z.object({
  id: z.number(),
  name: z.string(),
  known_for_department: text,
  profile_path: imagePath,
});

const titleCredits = z
  .object({
    cast: z.array(maker.extend({ character: text })).default([]),
    crew: z.array(maker.extend({ job: text })).default([]),
  })
  .default({ cast: [], crew: [] });
export type TitleCredits = z.infer<typeof titleCredits>;

export const movieResponse = z.object({
  id: z.number(),
  title: z.string(),
  overview: text,
  tagline: text,
  release_date: isoDate,
  release_dates: releaseDates.default({ results: [] }),
  credits: titleCredits,
  runtime: z.number().nullish(),
  poster_path: imagePath,
  backdrop_path: imagePath,
  genres,
});

const seasonSummary = z.object({
  season_number: z.number(),
  name: z.string(),
  overview: text,
  air_date: isoDate,
  poster_path: imagePath,
});

export const tvShowResponse = z.object({
  id: z.number(),
  name: z.string(),
  overview: text,
  tagline: text,
  status: text,
  first_air_date: isoDate,
  poster_path: imagePath,
  backdrop_path: imagePath,
  genres,
  seasons: z.array(seasonSummary).default([]),
  created_by: z
    .array(z.object({ id: z.number(), name: z.string(), profile_path: imagePath }))
    .default([]),
  credits: titleCredits,
});

const episode = z.object({
  episode_number: z.number(),
  name: text,
  overview: text,
  air_date: isoDate,
  runtime: z.number().nullish(),
  still_path: imagePath,
});

export const appendedSeasonsResponse = z.record(z.string(), z.unknown()).transform((response) =>
  Object.entries(response)
    .filter(([key]) => key.startsWith("season/"))
    .map(([key, value]) => ({
      seasonNumber: Number(key.slice("season/".length)),
      episodes: z.object({ episodes: z.array(episode).default([]) }).parse(value).episodes,
    })),
);

const movieSummary = z.object({
  id: z.number(),
  title: z.string(),
  release_date: isoDate,
  poster_path: imagePath,
  backdrop_path: imagePath,
  vote_average: z.number().nullish(),
  vote_count: z.number().nullish(),
  genre_ids: z.array(z.number()).default([]),
});
const tvSummary = z.object({
  id: z.number(),
  name: z.string(),
  first_air_date: isoDate,
  poster_path: imagePath,
  backdrop_path: imagePath,
  vote_average: z.number().nullish(),
  vote_count: z.number().nullish(),
  genre_ids: z.array(z.number()).default([]),
});

export const movieSearchResponse = z.object({ results: z.array(movieSummary) });
export const tvListResponse = z.object({ results: z.array(tvSummary) });

export const findResponse = z.object({
  movie_results: z.array(movieSummary).default([]),
  tv_results: z.array(tvSummary).default([]),
});
