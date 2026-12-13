import { z } from "zod";

const work = z.object({
  key: z.string(),
  title: z.string(),
  author_name: z.array(z.string()).default([]),
  first_publish_year: z.number().optional(),
  cover_i: z.number().optional(),
  number_of_pages_median: z.number().optional(),
  readinglog_count: z.number().optional(),
  // The languages the work has editions in, as three-letter codes.
  language: z.array(z.string()).default([]),
  // Every spelling of its authors' names on record, in any script.
  author_alternative_name: z.array(z.string()).default([]),
  // The edition that best answers the request, in the language asked for when there is one.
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
/** What readers are picking up this week, in the same shape as a search's works. */
export const trendingResponse = z.object({ works: z.array(work) });

export const workResponse = z.object({
  key: z.string(),
  // Present when this work was merged into another one.
  location: z.string().optional(),
  title: z.string().optional(),
  // Either plain text or a typed-text object, depending on when the record was last edited.
  description: z
    .union([z.string(), z.object({ value: z.string() }).transform(({ value }) => value)])
    .optional(),
  covers: z.array(z.number().nullable()).default([]),
  subjects: z.array(z.string()).default([]),
});
