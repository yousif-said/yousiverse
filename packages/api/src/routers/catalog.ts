import { libraryEntries, type MediaType, media, mediaTypes } from "@yousiverse/db/schema";
import type { CatalogPerson, CatalogSearchResult } from "@yousiverse/integrations/catalog";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { PROVIDER_FOR } from "../catalog/import";
import {
  authorsNamed,
  folded,
  ranked,
  searchProviders,
  searchThoroughly,
  storedTitlesLike,
} from "../catalog/search";
import { askingProcedure, type Context, publicProcedure, router } from "../trpc";

const MAX_SEARCH_PAGES = 5;

type SignedIn = Context & { session: NonNullable<Context["session"]> };

export async function withStatus<
  Title extends { type: MediaType; providerId: string; releaseDate: string | null },
>(ctx: SignedIn, found: Title[]) {
  const stored =
    found.length > 0
      ? await ctx.db
          .select({
            type: media.type,
            providerId: media.providerId,
            releaseDate: media.releaseDate,
            status: libraryEntries.status,
          })
          .from(media)
          .leftJoin(
            libraryEntries,
            and(
              eq(libraryEntries.mediaId, media.id),
              eq(libraryEntries.userId, ctx.session.user.id),
            ),
          )
          .where(
            inArray(
              media.providerId,
              found.map((title) => title.providerId),
            ),
          )
      : [];
  const storedAs = new Map(stored.map((title) => [`${title.type}:${title.providerId}`, title]));
  return found.map((title) => {
    const known = storedAs.get(`${title.type}:${title.providerId}`);
    return {
      ...title,
      releaseDate: known?.releaseDate ?? title.releaseDate,
      status: known?.status ?? null,
    };
  });
}

export const catalogRouter = router({
  preview: publicProcedure
    .input(z.object({ type: z.enum(mediaTypes), providerId: z.string().min(1).max(20) }))
    .query(async ({ ctx, input }) => {
      const [stored] = await ctx.db
        .select({
          title: media.title,
          overview: media.overview,
          posterUrl: media.posterUrl,
          backdropUrl: media.backdropUrl,
        })
        .from(media)
        .where(
          and(
            eq(media.provider, PROVIDER_FOR[input.type]),
            eq(media.type, input.type),
            eq(media.providerId, input.providerId),
            isNotNull(media.syncedAt),
          ),
        );
      return stored ?? null;
    }),

  search: askingProcedure
    .input(
      z.object({
        query: z.string().trim().min(1).max(100),
        types: z.array(z.enum(mediaTypes)).min(1).optional(),
        page: z.number().int().min(1).max(MAX_SEARCH_PAGES).default(1),
      }),
    )
    .query(async ({ ctx, input }) => {
      const wanted = new Set<MediaType>(input.types ?? mediaTypes);
      const providers = searchProviders.filter((provider) =>
        provider.types.some((type) => wanted.has(type)),
      );
      const [stored, outcomes] = await Promise.all([
        input.page === 1 ? storedTitlesLike(ctx.db, input.query, [...wanted]) : [],
        Promise.allSettled(
          providers.map((provider) => searchThoroughly(provider, input.query, input.page)),
        ),
      ]);

      const titles: CatalogSearchResult[] = [];
      const people: CatalogPerson[] = [];
      const unavailable: MediaType[] = [];
      let more = false;
      outcomes.forEach((outcome, index) => {
        if (outcome.status === "fulfilled") {
          titles.push(...outcome.value.titles);
          people.push(...outcome.value.people);
          more ||= outcome.value.more;
        } else {
          console.error("Catalog search failed for a provider.", outcome.reason);
          const failedTypes = providers[index]?.types ?? [];
          unavailable.push(...failedTypes.filter((type) => wanted.has(type)));
        }
      });
      const books = titles.filter((title) => title.type === "book");
      const found = folded([...titles, ...stored]).filter((title) => wanted.has(title.type));

      return {
        results: await withStatus(
          ctx,
          ranked(input.query, found).map(
            ({ otherNames: _names, authorKeys: _keys, ...title }) => title,
          ),
        ),
        unavailable,
        more: more && input.page < MAX_SEARCH_PAGES,
        creators: {
          people,
          authors: wanted.has("book") ? authorsNamed(input.query, books) : [],
        },
      };
    }),
});
