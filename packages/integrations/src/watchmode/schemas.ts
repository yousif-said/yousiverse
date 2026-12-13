import { z } from "zod";

export const titleSourcesResponse = z.array(
  z.object({
    source_id: z.number(),
    name: z.string(),

    type: z.string(),
    region: z.string(),
    web_url: z.string().nullable(),

    price: z.number().nullable(),
  }),
);

export const sourcesResponse = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    type: z.string(),

    logo_100px: z.string().nullish(),
  }),
);
