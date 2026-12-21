import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  type LinkKind,
  type LinkSource,
  linkKinds,
  linkSuggestions,
  media,
  mediaLinks,
  mediaTypes,
} from "@yousiverse/db/schema";
import { and, asc, count, desc, eq, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { ensureImported } from "../catalog/import";
import { parseTitleAddress } from "../links/address";
import { checkNextTitles, countDueForCheck } from "../links/suggest";
import { findUniverse, listUniverses, nameUniverse } from "../links/universes";
import { adminProcedure, canReview, protectedProcedure, router } from "../trpc";

const targetMedia = alias(media, "target_media");
const TITLES_PER_CHECK = 1;
const REVIEW_PAGE_SIZE = 50;
const MAX_PENDING_SUGGESTIONS_PER_PERSON = 20;
const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 300;

async function saveLink(
  db: Database,
  link: { fromMediaId: string; toMediaId: string; kind: LinkKind; source: LinkSource },
  verifiedBy: string,
) {
  if (link.fromMediaId === link.toMediaId) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "A title can't be linked to itself" });
  }
  const [saved] = await db
    .insert(mediaLinks)
    .values({ ...link, verifiedBy })
    .onConflictDoNothing()
    .returning({ id: mediaLinks.id });
  if (!saved) {
    throw new TRPCError({ code: "CONFLICT", message: "These titles are already linked" });
  }
  return saved;
}

export const linksRouter = router({
  universes: protectedProcedure.query(async ({ ctx }) => {
    const universes = await listUniverses(ctx.db);
    return universes.map(({ id, name, description, titles }) => ({
      id,
      name,
      description,
      titles,
    }));
  }),

  universe: protectedProcedure.input(z.object({ id: z.uuid() })).query(async ({ ctx, input }) => {
    const universe = await findUniverse(ctx.db, input.id);
    if (!universe) throw new TRPCError({ code: "NOT_FOUND" });
    return universe;
  }),

  universeOf: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const universe = await findUniverse(ctx.db, input.mediaId);
      return universe && { id: universe.id, name: universe.name };
    }),

  nameUniverse: adminProcedure
    .input(
      z.object({
        mediaId: z.uuid(),
        name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
        description: z.string().trim().max(MAX_DESCRIPTION_LENGTH).nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const universe = await findUniverse(ctx.db, input.mediaId);
      if (!universe) throw new TRPCError({ code: "NOT_FOUND" });
      const naming = { name: input.name, description: input.description || null };
      await nameUniverse(ctx.db, universe, naming, ctx.session.user.id);
      return { id: universe.id, ...naming };
    }),

  suggest: protectedProcedure
    .input(
      z.object({
        fromType: z.enum(mediaTypes),
        fromProviderId: z.string().min(1).max(40),
        toType: z.enum(mediaTypes),
        toProviderId: z.string().min(1).max(40),
        toTitle: z.string().trim().min(1).max(200),
        kind: z.enum(linkKinds),
        franchise: z.string().trim().max(MAX_NAME_LENGTH).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.fromType === input.toType && input.fromProviderId === input.toProviderId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Pick two different titles" });
      }
      const suggestedBy = ctx.session.user.id;
      const waiting = await ctx.db.$count(
        linkSuggestions,
        and(eq(linkSuggestions.suggestedBy, suggestedBy), eq(linkSuggestions.state, "pending")),
      );
      if (waiting >= MAX_PENDING_SUGGESTIONS_PER_PERSON) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "You have too many suggestions waiting. Wait until some are reviewed.",
        });
      }
      const fromMediaId = await ensureImported(ctx.db, {
        type: input.fromType,
        providerId: input.fromProviderId,
      });
      await ctx.db
        .insert(linkSuggestions)
        .values({
          mediaId: fromMediaId,
          targetType: input.toType,
          targetProviderId: input.toProviderId,
          targetTitle: input.toTitle,
          kind: input.kind,
          franchise: input.franchise || null,
          state: "pending",
          suggestedBy,
        })
        .onConflictDoNothing();
    }),

  canReview: protectedProcedure.query(({ ctx }) => canReview(ctx)),

  suggestions: adminProcedure.query(async ({ ctx }) => {
    const [pending, [waiting], uncheckedTitles, universes] = await Promise.all([
      ctx.db
        .select({
          id: linkSuggestions.id,
          kind: linkSuggestions.kind,
          reversed: linkSuggestions.reversed,
          franchise: linkSuggestions.franchise,
          mediaId: linkSuggestions.mediaId,
          targetMediaId: targetMedia.id,
          title: {
            type: media.type,
            providerId: media.providerId,
            title: media.title,
            releaseYear: media.releaseYear,
            posterUrl: media.posterUrl,
            backdropUrl: media.backdropUrl,
            artHue: media.artHue,
            artSaturation: media.artSaturation,
            posterAspect: media.posterAspect,
          },
          target: {
            type: linkSuggestions.targetType,
            providerId: linkSuggestions.targetProviderId,
            title: linkSuggestions.targetTitle,
            posterUrl: targetMedia.posterUrl,
            backdropUrl: targetMedia.backdropUrl,
            artHue: targetMedia.artHue,
            artSaturation: targetMedia.artSaturation,
            posterAspect: targetMedia.posterAspect,
          },
        })
        .from(linkSuggestions)
        .innerJoin(media, eq(media.id, linkSuggestions.mediaId))
        .leftJoin(
          targetMedia,
          and(
            eq(targetMedia.type, linkSuggestions.targetType),
            eq(targetMedia.providerId, linkSuggestions.targetProviderId),
          ),
        )
        .where(and(eq(linkSuggestions.state, "pending"), isNotNull(media.providerId)))
        // A title's closest connections first: enum order runs from adaptation to franchise.
        .orderBy(
          asc(media.title),
          asc(media.id),
          asc(linkSuggestions.kind),
          asc(linkSuggestions.targetTitle),
          asc(linkSuggestions.id),
        )
        .limit(REVIEW_PAGE_SIZE),
      ctx.db
        .select({ total: count() })
        .from(linkSuggestions)
        .where(eq(linkSuggestions.state, "pending")),
      countDueForCheck(ctx.db),
      listUniverses(ctx.db),
    ]);
    const universeOf = new Map(
      universes.flatMap(({ id, name, titles }) =>
        titles.map((title) => [title.mediaId, { id, name }] as const),
      ),
    );
    return {
      pending: pending.flatMap(({ title, mediaId, targetMediaId, ...suggestion }) => {
        if (!title.providerId) return [];
        const joins = [mediaId, targetMediaId].flatMap((id) => universeOf.get(id ?? "") ?? []);
        return {
          ...suggestion,
          title: { ...title, providerId: title.providerId },
          joins: joins.filter((one, at) => joins.findIndex((other) => other.id === one.id) === at),
          adds:
            joins.length === 1
              ? universeOf.has(mediaId)
                ? suggestion.target.title
                : title.title
              : null,
        };
      }),
      pendingCount: waiting?.total ?? 0,
      uncheckedTitles,
    };
  }),

  check: adminProcedure
    .input(z.object({ skip: z.number().int().min(0).max(10_000).default(0) }).optional())
    .mutation(({ ctx, input }) =>
      checkNextTitles(ctx.db, { limit: TITLES_PER_CHECK, skip: input?.skip ?? 0 }),
    ),

  approve: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const [suggestion] = await ctx.db
      .select()
      .from(linkSuggestions)
      .where(and(eq(linkSuggestions.id, input.id), eq(linkSuggestions.state, "pending")));
    if (!suggestion) throw new TRPCError({ code: "NOT_FOUND" });

    const targetId = await ensureImported(ctx.db, {
      type: suggestion.targetType,
      providerId: suggestion.targetProviderId,
    });
    const [fromMediaId, toMediaId] = suggestion.reversed
      ? [targetId, suggestion.mediaId]
      : [suggestion.mediaId, targetId];
    try {
      await saveLink(
        ctx.db,
        { fromMediaId, toMediaId, kind: suggestion.kind, source: "wikidata" },
        ctx.session.user.id,
      );
    } catch (error) {
      if (!(error instanceof TRPCError && error.code === "CONFLICT")) throw error;
    }
    await ctx.db
      .update(linkSuggestions)
      .set({ state: "approved", reviewedBy: ctx.session.user.id, reviewedAt: new Date() })
      .where(eq(linkSuggestions.id, suggestion.id));
  }),

  reject: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const rejected = await ctx.db
      .update(linkSuggestions)
      .set({ state: "rejected", reviewedBy: ctx.session.user.id, reviewedAt: new Date() })
      .where(and(eq(linkSuggestions.id, input.id), eq(linkSuggestions.state, "pending")))
      .returning({ id: linkSuggestions.id });
    if (rejected.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
  }),

  add: adminProcedure
    .input(
      z.object({
        from: z.string().max(300),
        to: z.string().max(300),
        kind: z.enum(linkKinds),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const from = parseTitleAddress(input.from);
      const to = parseTitleAddress(input.to);
      if (!from || !to) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Enter each title's URL, like /movies/603",
        });
      }
      const [fromMediaId, toMediaId] = await Promise.all([
        ensureImported(ctx.db, from),
        ensureImported(ctx.db, to),
      ]);
      return saveLink(
        ctx.db,
        { fromMediaId, toMediaId, kind: input.kind, source: "manual" },
        ctx.session.user.id,
      );
    }),

  verified: adminProcedure.query(async ({ ctx }) => {
    const from = alias(media, "from_media");
    const to = alias(media, "to_media");
    const links = await ctx.db
      .select({
        id: mediaLinks.id,
        kind: mediaLinks.kind,
        source: mediaLinks.source,
        from: { type: from.type, providerId: from.providerId, title: from.title },
        to: { type: to.type, providerId: to.providerId, title: to.title },
      })
      .from(mediaLinks)
      .innerJoin(from, eq(from.id, mediaLinks.fromMediaId))
      .innerJoin(to, eq(to.id, mediaLinks.toMediaId))
      .orderBy(desc(mediaLinks.createdAt), asc(mediaLinks.id))
      .limit(REVIEW_PAGE_SIZE);
    return links.flatMap((link) =>
      link.from.providerId && link.to.providerId
        ? {
            ...link,
            from: { ...link.from, providerId: link.from.providerId },
            to: { ...link.to, providerId: link.to.providerId },
          }
        : [],
    );
  }),

  remove: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const removed = await ctx.db
      .delete(mediaLinks)
      .where(eq(mediaLinks.id, input.id))
      .returning({ id: mediaLinks.id });
    if (removed.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
  }),
});
