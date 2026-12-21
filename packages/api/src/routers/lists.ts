import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  follows,
  listItems,
  lists,
  type MediaType,
  media,
  mediaTypes,
  profiles,
  visibilities,
} from "@yousiverse/db/schema";
import { and, desc, eq, ilike, inArray, isNotNull, lte, notInArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { ensureImported } from "../catalog/import";
import { containing } from "../containing";
import { genresOf } from "../genres";
import { shownName, shownPicture } from "../people";
import { usualVisibility } from "../saving";
import { titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { areFriends, isBlockedBetween, visibleToOthers } from "../visibility";

const MAX_LISTS_FROM_FOLLOWING = 24;
const MAX_LISTS_FOUND = 8;
const TILE_TITLES = 4;
const MAX_TITLES_REORDERED = 5000;

const listId = z.uuid();
const mediaId = z.uuid();
const details = {
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(visibilities).optional(),
  mediaTypes: z
    .array(z.enum(mediaTypes))
    .optional()
    .transform((chosen) => chosen && mediaTypes.filter((type) => chosen.includes(type))),
};

async function requireOwnList(db: Database, userId: string, id: string) {
  const [list] = await db
    .select({ id: lists.id, mediaTypes: lists.mediaTypes })
    .from(lists)
    .where(and(eq(lists.id, id), eq(lists.userId, userId)));
  if (!list) throw new TRPCError({ code: "NOT_FOUND" });
  return list;
}

function requireCovered(list: { mediaTypes: MediaType[] }, type: MediaType) {
  if (list.mediaTypes.length > 0 && !list.mediaTypes.includes(type)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "This list doesn't include that media type",
    });
  }
}

async function putOnList(db: Database, listId: string, mediaId: string) {
  await db.insert(listItems).values({ listId, mediaId }).onConflictDoNothing();
  await db.update(lists).set({ updatedAt: sql`now()` }).where(eq(lists.id, listId));
}

export const itemCount = sql<number>`(select count(*)::int from "list_items" inner join "media" on "media"."id" = "list_items"."media_id" where "list_items"."list_id" = "lists"."id" and "media"."provider_id" is not null)`;

const tileFields = {
  id: lists.id,
  name: lists.name,
  description: lists.description,
  visibility: lists.visibility,
  mediaTypes: lists.mediaTypes,
  itemCount,
};

export async function withArtwork<List extends { id: string }>(
  db: Database,
  found: List[],
  perList = TILE_TITLES,
) {
  if (found.length === 0) return [];
  const ranked = db
    .select({
      listId: listItems.listId,
      ...titleSummary,
      position:
        sql<number>`row_number() over (partition by ${listItems.listId} order by ${listItems.createdAt}, ${media.title})`.as(
          "position",
        ),
    })
    .from(listItems)
    .innerJoin(media, eq(media.id, listItems.mediaId))
    .where(
      and(
        inArray(
          listItems.listId,
          found.map((list) => list.id),
        ),
        isNotNull(media.providerId),
      ),
    )
    .as("ranked");
  const titles = withPages(
    await db
      .select()
      .from(ranked)
      .where(lte(ranked.position, perList))
      .orderBy(ranked.listId, ranked.position),
  );

  return found.map((list) => ({
    ...list,
    artwork: titles
      .filter((title) => title.listId === list.id)
      .map(({ listId: _listId, position: _position, ...title }) => title),
  }));
}

export const listsRouter = router({
  mine: protectedProcedure.query(async ({ ctx }) =>
    withArtwork(
      ctx.db,
      await ctx.db
        .select(tileFields)
        .from(lists)
        .where(eq(lists.userId, ctx.session.user.id))
        .orderBy(desc(lists.updatedAt), lists.name),
    ),
  ),

  fromFollowing: protectedProcedure.query(async ({ ctx }) => {
    const viewerId = ctx.session.user.id;
    const followed = ctx.db
      .select({ id: follows.followedId })
      .from(follows)
      .where(eq(follows.followerId, viewerId));
    return withArtwork(
      ctx.db,
      await ctx.db
        .select({
          ...tileFields,
          owner: profiles.username,
          ownerName: shownName,
          ownerPicture: shownPicture,
        })
        .from(lists)
        .innerJoin(profiles, eq(profiles.userId, lists.userId))
        .where(
          and(
            inArray(lists.userId, followed),
            visibleToOthers(viewerId, lists.userId, lists.visibility),
          ),
        )
        .orderBy(desc(lists.updatedAt), lists.name)
        .limit(MAX_LISTS_FROM_FOLLOWING),
    );
  }),

  search: protectedProcedure
    .input(z.object({ query: z.string().trim().min(1).max(100) }))
    .query(({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const mine = sql<boolean>`${lists.userId} = ${viewerId}`;
      return ctx.db
        .select({ id: lists.id, name: lists.name, owner: profiles.username, mine })
        .from(lists)
        .innerJoin(profiles, eq(profiles.userId, lists.userId))
        .where(
          and(
            ilike(lists.name, containing(input.query)),
            or(mine, visibleToOthers(viewerId, lists.userId, lists.visibility)),
          ),
        )
        .orderBy(desc(mine), lists.name)
        .limit(MAX_LISTS_FOUND);
    }),

  forTitle: protectedProcedure.input(z.object({ mediaId })).query(({ ctx, input }) =>
    ctx.db
      .select({
        id: lists.id,
        name: lists.name,
        mediaTypes: lists.mediaTypes,
        contains: sql<boolean>`${listItems.id} is not null`,
      })
      .from(lists)
      .leftJoin(
        listItems,
        and(eq(listItems.listId, lists.id), eq(listItems.mediaId, input.mediaId)),
      )
      .where(eq(lists.userId, ctx.session.user.id))
      .orderBy(lists.name),
  ),

  get: protectedProcedure.input(z.object({ id: listId })).query(async ({ ctx, input }) => {
    const [list] = await ctx.db
      .select({
        id: lists.id,
        userId: lists.userId,
        name: lists.name,
        description: lists.description,
        visibility: lists.visibility,
        mediaTypes: lists.mediaTypes,
        owner: profiles.username,
        ownerName: shownName,
        ownerPicture: shownPicture,
      })
      .from(lists)
      .leftJoin(profiles, eq(profiles.userId, lists.userId))
      .where(eq(lists.id, input.id));
    if (!list) throw new TRPCError({ code: "NOT_FOUND" });
    const viewerId = ctx.session.user.id;
    const isOwner = list.userId === viewerId;
    if (!isOwner) {
      if (list.visibility === "private") throw new TRPCError({ code: "NOT_FOUND" });
      const [blocked, friends] = await Promise.all([
        isBlockedBetween(ctx.db, viewerId, list.userId),
        list.visibility === "friends" ? areFriends(ctx.db, viewerId, list.userId) : true,
      ]);
      if (blocked || !friends) throw new TRPCError({ code: "NOT_FOUND" });
    }

    const items = await ctx.db
      .select({ ...titleSummary, genres: media.genres })
      .from(listItems)
      .innerJoin(media, eq(media.id, listItems.mediaId))
      .where(eq(listItems.listId, list.id))
      .orderBy(sql`${listItems.position} asc nulls last`, listItems.createdAt, media.title);

    const { userId: _userId, ...publicFields } = list;
    return {
      ...publicFields,
      isOwner,
      items: withPages(items).map((item) => ({ ...item, genres: genresOf(item.genres) })),
    };
  }),

  create: protectedProcedure.input(z.object(details)).mutation(async ({ ctx, input }) => {
    const [list] = await ctx.db
      .insert(lists)
      .values({
        userId: ctx.session.user.id,
        ...input,
        description: input.description || null,
        visibility: input.visibility ?? (await usualVisibility(ctx.db, ctx.session.user.id)),
      })
      .returning({ id: lists.id });
    if (!list) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    return list;
  }),

  update: protectedProcedure
    .input(z.object({ id: listId, ...details }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...changes } = input;
      await requireOwnList(ctx.db, ctx.session.user.id, id);
      if (changes.mediaTypes && changes.mediaTypes.length > 0) {
        const [left] = await ctx.db
          .select({ type: media.type })
          .from(listItems)
          .innerJoin(media, eq(media.id, listItems.mediaId))
          .where(and(eq(listItems.listId, id), notInArray(media.type, changes.mediaTypes)))
          .limit(1);
        if (left) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Remove titles of unchecked media types before saving",
          });
        }
      }
      await ctx.db
        .update(lists)
        .set({ ...changes, description: changes.description || null })
        .where(eq(lists.id, id));
    }),

  remove: protectedProcedure.input(z.object({ id: listId })).mutation(async ({ ctx, input }) => {
    await ctx.db
      .delete(lists)
      .where(and(eq(lists.id, input.id), eq(lists.userId, ctx.session.user.id)));
  }),

  addItem: protectedProcedure
    .input(z.object({ listId, mediaId }))
    .mutation(async ({ ctx, input }) => {
      const list = await requireOwnList(ctx.db, ctx.session.user.id, input.listId);
      const [title] = await ctx.db
        .select({ type: media.type })
        .from(media)
        .where(eq(media.id, input.mediaId));
      if (!title) throw new TRPCError({ code: "NOT_FOUND" });
      requireCovered(list, title.type);
      await putOnList(ctx.db, input.listId, input.mediaId);
    }),

  addFound: protectedProcedure
    .input(z.object({ listId, type: z.enum(mediaTypes), providerId: z.string().min(1).max(20) }))
    .mutation(async ({ ctx, input }) => {
      const list = await requireOwnList(ctx.db, ctx.session.user.id, input.listId);
      requireCovered(list, input.type);
      const found = await ensureImported(ctx.db, {
        type: input.type,
        providerId: input.providerId,
      });
      await putOnList(ctx.db, input.listId, found);
      return { mediaId: found };
    }),

  removeItem: protectedProcedure
    .input(z.object({ listId, mediaId }))
    .mutation(async ({ ctx, input }) => {
      await requireOwnList(ctx.db, ctx.session.user.id, input.listId);
      await ctx.db
        .delete(listItems)
        .where(and(eq(listItems.listId, input.listId), eq(listItems.mediaId, input.mediaId)));
    }),

  reorder: protectedProcedure
    .input(z.object({ listId, mediaIds: z.array(mediaId).max(MAX_TITLES_REORDERED) }))
    .mutation(async ({ ctx, input }) => {
      await requireOwnList(ctx.db, ctx.session.user.id, input.listId);
      await ctx.db.transaction(async (tx) => {
        const order = sql`${sql.param(input.mediaIds)}::uuid[]`;
        await tx
          .update(listItems)
          .set({ position: sql`array_position(${order}, ${listItems.mediaId}) - 1` })
          .where(
            and(eq(listItems.listId, input.listId), sql`${listItems.mediaId} = any(${order})`),
          );
        await tx.update(lists).set({ updatedAt: sql`now()` }).where(eq(lists.id, input.listId));
      });
    }),
});
