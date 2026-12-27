import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import {
  type AlertKind,
  alertKinds,
  alerts,
  availabilityChecks,
  emailPreferences,
  gameDeals,
  type MediaType,
  media,
  userSubscriptions,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, inArray, isNotNull, isNull, max, min, sql } from "drizzle-orm";
import { z } from "zod";
import { findMetAlerts } from "../alerts/conditions";
import { ensureEmailPreferences, STREAMING_REFRESHES_PER_RUN } from "../alerts/run";
import { ensureGamePrices, findGame } from "../availability/game-prices";
import { ensureStreamingOffers, findStreamableTitle } from "../availability/streaming";
import { titleSummary } from "../titles";
import { protectedProcedure, publicProcedure, router } from "../trpc";

const KINDS_FOR: Record<MediaType, AlertKind[]> = {
  movie: ["on_my_subscriptions", "streamable"],
  tv: ["on_my_subscriptions", "streamable"],
  game: ["price_at_most"],
  book: [],
};

const MAX_ALERTS_PER_PERSON = 100;
const MAX_TARGET_CENTS = 100_000;

const alertFields = {
  id: alerts.id,
  kind: alerts.kind,
  targetCents: alerts.targetCents,
  triggeredAt: alerts.triggeredAt,
  outcome: alerts.outcome,
  isNew: sql<boolean>`${alerts.triggeredAt} is not null and ${alerts.seenAt} is null`,
};

export const alertsRouter = router({
  forTitle: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const [[title], mine] = await Promise.all([
        ctx.db.select({ type: media.type }).from(media).where(eq(media.id, input.mediaId)),
        ctx.db
          .select(alertFields)
          .from(alerts)
          .where(and(eq(alerts.userId, ctx.session.user.id), eq(alerts.mediaId, input.mediaId)))
          .orderBy(asc(alerts.kind)),
      ]);
      if (!title) throw new TRPCError({ code: "NOT_FOUND" });
      return { kinds: KINDS_FOR[title.type], alerts: mine };
    }),

  set: protectedProcedure
    .input(
      z.object({
        mediaId: z.uuid(),
        kind: z.enum(alertKinds),
        targetCents: z.number().int().min(1).max(MAX_TARGET_CENTS).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [title] = await ctx.db
        .select({ type: media.type })
        .from(media)
        .where(eq(media.id, input.mediaId));
      if (!title) throw new TRPCError({ code: "NOT_FOUND" });
      if (!KINDS_FOR[title.type].includes(input.kind)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "That alert isn't available for this media type",
        });
      }
      const isPrice = input.kind === "price_at_most";
      if (isPrice !== (input.targetCents !== undefined)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Enter a target price for a price alert",
        });
      }

      if (input.kind === "on_my_subscriptions") {
        const subscriptions = await ctx.db.$count(
          userSubscriptions,
          eq(userSubscriptions.userId, userId),
        );
        if (subscriptions === 0) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Select your subscriptions in Settings first",
          });
        }
      }
      const existing = await ctx.db.$count(alerts, eq(alerts.userId, userId));
      if (existing >= MAX_ALERTS_PER_PERSON) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: `You can have ${MAX_ALERTS_PER_PERSON} alerts. Remove one you no longer need first.`,
        });
      }

      if (isPrice) {
        const game = await findGame(ctx.db, input.mediaId);
        if (game) await ensureGamePrices(ctx.db, game);
      } else {
        const streamable = await findStreamableTitle(ctx.db, input.mediaId);
        if (streamable) await ensureStreamingOffers(ctx.db, streamable, { askedBy: userId });
      }

      const fresh = {
        targetCents: input.targetCents ?? null,
        createdAt: new Date(),
        triggeredAt: null,
        outcome: null,
        notifiedAt: null,
        seenAt: null,
      };
      const [alert] = await ctx.db
        .insert(alerts)
        .values({ userId, mediaId: input.mediaId, kind: input.kind, ...fresh })
        .onConflictDoUpdate({ target: [alerts.userId, alerts.mediaId, alerts.kind], set: fresh })
        .returning({ id: alerts.id });
      if (!alert) throw new Error("Setting an alert returned no row.");

      const [alreadyTrue] = await findMetAlerts(ctx.db, alert.id);
      if (alreadyTrue) {
        await ctx.db.delete(alerts).where(eq(alerts.id, alert.id));
        throw new TRPCError({
          code: "CONFLICT",
          message: `No alert needed: it is ${alreadyTrue.outcome}.`,
        });
      }
      await ensureEmailPreferences(ctx.db, userId);
      return alert;
    }),

  remove: protectedProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const [removed] = await ctx.db
      .delete(alerts)
      .where(and(eq(alerts.id, input.id), eq(alerts.userId, ctx.session.user.id)))
      .returning({
        mediaId: alerts.mediaId,
        kind: alerts.kind,
        targetCents: alerts.targetCents,
        triggeredAt: alerts.triggeredAt,
        outcome: alerts.outcome,
      });
    if (!removed) throw new TRPCError({ code: "NOT_FOUND" });
    return removed;
  }),

  /** Puts back what `remove` took away, as it was, without asking a provider again. */
  restore: protectedProcedure
    .input(
      z.object({
        mediaId: z.uuid(),
        kind: z.enum(alertKinds),
        targetCents: z.number().int().min(1).max(MAX_TARGET_CENTS).nullable(),
        triggeredAt: z.coerce.date().nullable(),
        outcome: z.string().max(200).nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [title] = await ctx.db
        .select({ type: media.type })
        .from(media)
        .where(eq(media.id, input.mediaId));
      if (!title) throw new TRPCError({ code: "NOT_FOUND" });
      const isPrice = input.kind === "price_at_most";
      if (!KINDS_FOR[title.type].includes(input.kind) || isPrice !== (input.targetCents !== null)) {
        throw new TRPCError({ code: "BAD_REQUEST" });
      }
      if ((await ctx.db.$count(alerts, eq(alerts.userId, userId))) >= MAX_ALERTS_PER_PERSON) {
        throw new TRPCError({ code: "PRECONDITION_FAILED" });
      }
      await ctx.db
        .insert(alerts)
        .values({ ...input, userId, notifiedAt: input.triggeredAt, seenAt: input.triggeredAt })
        .onConflictDoNothing({ target: [alerts.userId, alerts.mediaId, alerts.kind] });
    }),

  mine: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const cheapest = ctx.db
      .select({
        mediaId: gameDeals.mediaId,
        nowCents: min(gameDeals.priceCents).as("now_cents"),
        regularCents: max(gameDeals.regularPriceCents).as("regular_cents"),
      })
      .from(gameDeals)
      .where(
        inArray(
          gameDeals.mediaId,
          ctx.db.select({ mediaId: alerts.mediaId }).from(alerts).where(eq(alerts.userId, userId)),
        ),
      )
      .groupBy(gameDeals.mediaId)
      .as("cheapest");

    const [mine, [preferences]] = await Promise.all([
      ctx.db
        .select({
          ...alertFields,
          title: titleSummary,
          checkedAt: availabilityChecks.checkedAt,
          nowCents: cheapest.nowCents,
          regularCents: cheapest.regularCents,
          lowestCents: availabilityChecks.lowestPriceCents,
        })
        .from(alerts)
        .innerJoin(media, eq(media.id, alerts.mediaId))
        .leftJoin(availabilityChecks, eq(availabilityChecks.mediaId, alerts.mediaId))
        .leftJoin(cheapest, eq(cheapest.mediaId, alerts.mediaId))
        .where(and(eq(alerts.userId, userId), isNotNull(media.providerId)))
        .orderBy(sql`${alerts.triggeredAt} desc nulls last`, asc(media.title), desc(alerts.id)),
      ctx.db
        .select({ alertEmails: emailPreferences.alertEmails })
        .from(emailPreferences)
        .where(eq(emailPreferences.userId, userId)),
    ]);
    return {
      alerts: mine.flatMap(({ title, nowCents, regularCents, lowestCents, ...alert }) => {
        if (!title.providerId) return [];
        const price =
          alert.kind === "price_at_most" && nowCents !== null && regularCents !== null
            ? { nowCents, regularCents, lowestCents }
            : null;
        return { ...alert, title: { ...title, providerId: title.providerId }, price };
      }),
      emails: preferences?.alertEmails ?? true,
      limit: MAX_ALERTS_PER_PERSON,
      checkedPerDay: STREAMING_REFRESHES_PER_RUN,
    };
  }),

  markSeen: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db
      .update(alerts)
      .set({ seenAt: new Date() })
      .where(
        and(
          eq(alerts.userId, ctx.session.user.id),
          isNotNull(alerts.triggeredAt),
          isNull(alerts.seenAt),
        ),
      );
  }),

  setEmails: protectedProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .insert(emailPreferences)
        .values({
          userId: ctx.session.user.id,
          alertEmails: input.enabled,
          unsubscribeToken: randomBytes(24).toString("base64url"),
        })
        .onConflictDoUpdate({
          target: emailPreferences.userId,
          set: { alertEmails: input.enabled },
        });
    }),

  unsubscribe: publicProcedure
    .input(z.object({ token: z.string().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(emailPreferences)
        .set({ alertEmails: false })
        .where(eq(emailPreferences.unsubscribeToken, input.token));
    }),
});
