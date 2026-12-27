import { mediaTypes } from "@yousiverse/db/schema";
import { z } from "zod";
import { usToday } from "../calendar/dates";
import {
  ensureShelves,
  pageOfShelf,
  readShelves,
  SHELF_KINDS,
  shelvesOf,
} from "../discover/shelves";
import { GENRES, genreInput, genreOfSlug, mediaWith } from "../genres";
import { dealByMedium } from "../recommendations/score";
import { askingProcedure, protectedProcedure, router } from "../trpc";
import { withStatus } from "./catalog";

const SHELF_SHOWN = 20;
export const MAX_SHELF_PAGES = 5;

export const discoverRouter = router({
  shelf: askingProcedure
    .input(
      z.object({
        kind: z.enum(SHELF_KINDS),
        type: z.enum(mediaTypes).optional(),
        genre: genreInput,
        page: z.number().int().min(1).max(MAX_SHELF_PAGES).default(1),
      }),
    )
    .query(async ({ ctx, input }) => {
      const today = usToday();
      const media = shelvesOf(
        input.kind,
        input.type ? [input.type] : mediaTypes,
        genreOfSlug(input.genre),
      );
      const upTo = input.page * SHELF_SHOWN;
      // Each provider page is dealt across its media on its own and the pages follow one another, so the order of what came before never changes when a further page arrives.
      const through = async (providerPages: number) => {
        const shelves = media.flatMap((shelf) =>
          Array.from({ length: providerPages }, (_, index) => ({ ...shelf, page: index + 1 })),
        );
        const complete = await ensureShelves(ctx.db, shelves, today);
        const held = await readShelves(ctx.db, shelves);
        const seen = new Set<string>();
        const titles = Array.from({ length: providerPages }, (_, index) => {
          const fresh = held.filter((title) => {
            const key = `${title.type}:${title.providerId}`;
            if (pageOfShelf(title.shelf) !== index + 1 || seen.has(key)) return false;
            // A shelf fetched yesterday may hold what came out today.
            if (input.kind === "soon" && (title.releaseDate ?? "9999") <= today) return false;
            seen.add(key);
            return true;
          });
          return dealByMedium(fresh, (title) => title.type, fresh.length);
        }).flat();
        return { complete, titles };
      };
      // Twenty titles a page, so four media reach their providers' second pages at the fifth.
      let providerPages = Math.ceil(input.page / Math.max(1, media.length));
      let found = await through(providerPages);
      // A provider page that came up short (a repeat, a thin genre) is made up from the next one, never on the first page.
      while (
        input.page > 1 &&
        found.titles.length < upTo &&
        found.complete &&
        providerPages < MAX_SHELF_PAGES
      ) {
        const further = await through(++providerPages);
        const grew = further.titles.length > found.titles.length;
        found = further;
        if (!grew) break;
      }
      const shown = found.titles
        .slice(upTo - SHELF_SHOWN, upTo)
        .map(({ shelf: _shelf, ...title }) => title);
      return {
        titles: await withStatus(ctx, shown),
        incomplete: !found.complete,
        more: input.page < MAX_SHELF_PAGES && found.titles.length >= upTo,
      };
    }),

  genres: protectedProcedure
    .input(z.object({ type: z.enum(mediaTypes).optional() }))
    .query(({ input }) =>
      GENRES.filter((genre) => !input.type || mediaWith(genre).includes(input.type)),
    ),
});
