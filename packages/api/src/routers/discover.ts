import { mediaTypes } from "@yousiverse/db/schema";
import { z } from "zod";
import { usToday } from "../calendar/dates";
import { ensureShelves, readShelves, SHELF_KINDS, shelvesOf } from "../discover/shelves";
import { GENRES, genreInput, genreOfSlug, mediaWith } from "../genres";
import { dealByMedium } from "../recommendations/score";
import { protectedProcedure, router } from "../trpc";
import { withStatus } from "./catalog";

/** How many titles a shelf shows: of one medium, and of all four mixed. */
const SHELF_SHOWN = 20;

export const discoverRouter = router({
  /**
   * One of Discover's shelves: what is trending, new, coming soon, or acclaimed, of one medium
   * or of all four taking turns, and perhaps of one genre. The same for everyone, apart from
   * the mark on a title already in the viewer's library. A shelf is served from its stored
   * copy; one nobody has asked for today (a genre's) is fetched first. `incomplete` says a
   * provider could not be reached, so something is missing or a day old.
   */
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

  /** The genres Discover has shelves of, for one medium or for any, in the menu's order. */
  genres: protectedProcedure
    .input(z.object({ type: z.enum(mediaTypes).optional() }))
    .query(({ input }) =>
      GENRES.filter((genre) => !input.type || mediaWith(genre).includes(input.type)),
    ),
});
