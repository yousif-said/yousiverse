import { mediaTypes } from "@yousiverse/db/schema";
import { z } from "zod";
import { usToday } from "../calendar/dates";
import { ensureShelves, readShelves, SHELF_KINDS, shelvesOf } from "../discover/shelves";
import { GENRES, genreInput, genreOfSlug, mediaWith } from "../genres";
import { dealByMedium } from "../recommendations/score";
import { protectedProcedure, router } from "../trpc";
import { withStatus } from "./catalog";

const SHELF_SHOWN = 20;

export const discoverRouter = router({
  shelf: protectedProcedure
    .input(
      z.object({
        kind: z.enum(SHELF_KINDS),
        type: z.enum(mediaTypes).optional(),
        genre: genreInput,
      }),
    )
    .query(async ({ ctx, input }) => {
      const today = usToday();
      const shelves = shelvesOf(
        input.kind,
        input.type ? [input.type] : mediaTypes,
        genreOfSlug(input.genre),
      );
      const complete = await ensureShelves(ctx.db, shelves, today);
      const held = (await readShelves(ctx.db, shelves))
        // A shelf fetched yesterday may hold what came out today.
        .filter((title) => input.kind !== "soon" || (title.releaseDate ?? "9999") > today)
        .map(({ shelf: _shelf, ...title }) => title);
      const titles = dealByMedium(held, (title) => title.type, SHELF_SHOWN);
      return { titles: await withStatus(ctx, titles), incomplete: !complete };
    }),

  genres: protectedProcedure
    .input(z.object({ type: z.enum(mediaTypes).optional() }))
    .query(({ input }) =>
      GENRES.filter((genre) => !input.type || mediaWith(genre).includes(input.type)),
    ),
});
