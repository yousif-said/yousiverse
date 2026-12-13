import { z } from "zod";

const work = z.object({
  key: z.string(),
  title: z.string(),
  author_name: z.array(z.string()).default([]),

  author_key: z.array(z.string()).default([]),
  first_publish_year: z.number().optional(),
  cover_i: z.number().optional(),
  number_of_pages_median: z.number().optional(),
  readinglog_count: z.number().optional(),

  language: z.array(z.string()).default([]),

  author_alternative_name: z.array(z.string()).default([]),

  editions: z
    .object({
      docs: z.array(
        z.object({
          title: z.string().optional(),
          language: z.array(z.string()).default([]),
          cover_i: z.number().optional(),
        }),
      ),
    })
    .optional(),
});

export const searchResponse = z.object({ docs: z.array(work) });

export const trendingResponse = z.object({ works: z.array(work) });

export const workResponse = z.object({
  key: z.string(),

  location: z.string().optional(),
  title: z.string().optional(),

  description: z
    .union([z.string(), z.object({ value: z.string() }).transform(({ value }) => value)])
    .optional(),
  covers: z.array(z.number().nullable()).default([]),
  subjects: z.array(z.string()).default([]),
});

export const authorResponse = z.object({
  key: z.string(),
  location: z.string().optional(),
  name: z.string().optional(),
  alternate_names: z.array(z.string()).default([]),

  photos: z.array(z.number().nullable()).default([]),
});

export const authorSearchResponse = z.object({
  docs: z.array(z.object({ key: z.string(), name: z.string() })),
});
