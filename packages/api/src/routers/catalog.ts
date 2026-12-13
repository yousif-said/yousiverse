import {
  type LibraryStatus,
  libraryEntries,
  type MediaType,
  media,
  mediaTypes,
} from "@yousiverse/db/schema";
import type { CatalogPerson, CatalogSearchResult } from "@yousiverse/integrations/catalog";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { z } from "zod";
import {
  authorsNamed,
  folded,
  ranked,
  searchProviders,
  searchThoroughly,
  storedTitlesLike,
} from "../catalog/search";
import { remembered } from "../shared-cache";
import { type Context, protectedProcedure, publicProcedure, router } from "../trpc";

const MAX_PEOPLE = 4;
/** A creator's page changes rarely, so what the provider said is reused for a day. */
const CREATOR_KEPT_SECONDS = 24 * 60 * 60;

type SignedIn = Context & { session: NonNullable<Context["session"]> };

/** Adds the signed-in person's library status to each title, or null where they have none. */
export async function withStatus<Title extends { type: MediaType; providerId: string }>(
  ctx: SignedIn,
  found: Title[],
) {
  const inLibrary =
    found.length > 0
      ? await ctx.db
          .select({
            type: media.type,
            providerId: media.providerId,
            status: libraryEntries.status,
          })
          .from(libraryEntries)
          .innerJoin(media, eq(media.id, libraryEntries.mediaId))
          .where(
            and(
              eq(libraryEntries.userId, ctx.session.user.id),
              inArray(
                media.providerId,
                found.map((title) => title.providerId),
              ),
            ),
          )
      : [];
  const statusOf = new Map<string, LibraryStatus>(
    inLibrary.map((entry) => [`${entry.type}:${entry.providerId}`, entry.status]),
  );
  return found.map((title) => ({
    ...title,
    status: statusOf.get(`${title.type}:${title.providerId}`) ?? null,
  }));
}

export const catalogRouter = router({
  /**
   * What a shared link to a title shows before anyone signs in: its name, a line about it, and
   * its artwork, from the stored copy only. Null for a title nobody has opened. This is the one
   * thing about the catalog a signed-out caller may read, and it never asks a provider.
   */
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
            eq(media.type, input.type),
            eq(media.providerId, input.providerId),
            isNotNull(media.syncedAt),
          ),
        );
      return stored ?? null;
    }),

  /**
   * Searches the providers for the requested media types (all of them by default) at once.
   * A provider that fails does not fail the search: its media types are listed in
   * `unavailable` so the page can say what is missing. Results from every medium are in one
   * order, by one `score`: mostly how closely their names answer what was typed, partly how
   * well known they are. A provider that finds nothing close is asked again with a word cut
   * short, and the titles the app already holds are looked through for a misspelled name.
   * Each result carries the signed-in person's library status, or null.
   *
   * `creators` are the people the search may have been about: those who make films and shows,
   * when movies or TV were searched, and authors, when books were.
   */
  search: protectedProcedure
    .input(
      z.object({
        query: z.string().trim().min(1).max(100),
        types: z.array(z.enum(mediaTypes)).min(1).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const wanted = new Set<MediaType>(input.types ?? mediaTypes);
      const providers = searchProviders.filter((provider) =>
        provider.types.some((type) => wanted.has(type)),
      );
      const [stored, outcomes] = await Promise.all([
        storedTitlesLike(ctx.db, input.query, [...wanted]),
        Promise.allSettled(providers.map((provider) => searchThoroughly(provider, input.query))),
      ]);

      const titles: CatalogSearchResult[] = [];
      const people: CatalogPerson[] = [];
      const unavailable: MediaType[] = [];
      outcomes.forEach((outcome, index) => {
        if (outcome.status === "fulfilled") {
          titles.push(...outcome.value.titles);
          people.push(...outcome.value.people);
        } else {
          console.error("Catalog search failed for a provider.", outcome.reason);
          const failedTypes = providers[index]?.types ?? [];
          unavailable.push(...failedTypes.filter((type) => wanted.has(type)));
        }
      });
      const books = titles.filter((title) => title.type === "book");
      // A provider's own copy of a title comes first, so it is the one kept when the app holds
      // the title too: only the provider says how well known it is.
      const found = folded([...titles, ...stored]).filter((title) => wanted.has(title.type));

      return {
        // The other names a title goes by have done their work in the ranking.
        results: await withStatus(
          ctx,
          ranked(input.query, found).map(({ otherNames: _names, ...title }) => title),
        ),
        unavailable,
        creators: {
          people: people.slice(0, MAX_PEOPLE),
          authors: wanted.has("book") ? authorsNamed(input.query, books) : [],
        },
      };
    }),

  /**
   * Someone who makes films and shows, and what they made: the titles they are known for
   * first. Their titles are not stored until someone opens one.
   */
  person: protectedProcedure
    .input(z.object({ id: z.string().regex(/^\d{1,12}$/) }))
    .query(async ({ ctx, input }) => {
      const person = await remembered(`tmdb-person:${input.id}`, CREATOR_KEPT_SECONDS, () =>
        tmdb.getPerson(input.id),
      );
      const credits = await withStatus(ctx, person.credits);
      return { ...person, credits };
    }),

  /** An author's books that have an English edition, the most widely published first. */
  author: protectedProcedure
    .input(z.object({ name: z.string().trim().min(1).max(100) }))
    .query(async ({ ctx, input }) => ({
      name: input.name,
      books: await withStatus(
        ctx,
        await remembered(
          `open-library-author:${input.name.toLowerCase()}`,
          CREATOR_KEPT_SECONDS,
          () => openLibrary.getByAuthor(input.name),
        ),
      ),
    })),
});
