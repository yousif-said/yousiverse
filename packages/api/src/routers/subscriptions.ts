import { TRPCError } from "@trpc/server";
import { streamingServices, userSubscriptions } from "@yousiverse/db/schema";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { ensureServiceList } from "../availability/services";
import { protectedProcedure, router } from "../trpc";

/**
 * The services most people in the US have, in the order they are offered, by the name the
 * provider gives each. The provider's own order puts small channels above these, so the first
 * screen of choices is ours. Any of these it stops listing is simply left out.
 */
export const POPULAR_SERVICES = [
  "Netflix",
  "Hulu",
  "HBO Max",
  "Prime Video",
  "Disney+",
  "AppleTV+",
  "Paramount+",
  "Peacock Premium",
  "YouTube TV",
  "Youtube Premium",
  "ESPN+",
  "fuboTV",
  "Sling TV",
  "STARZ",
  "MGM+",
  "Crunchyroll Premium",
];

/**
 * The better known of the rest, most widely used first, for "More services". The provider
 * ranks only a handful and lists the others by name, so this order is ours too.
 */
const MORE_SERVICES = [
  "Discovery+",
  "AMC+",
  "Philo",
  "DIRECTV Stream",
  "Paramount+ with Showtime",
  "BET+",
  "Britbox",
  "Shudder",
  "The Criterion Channel",
  "Acorn TV",
  "Hallmark Movies Now",
  "NFL Sunday Ticket",
  "NFL+",
  "NBA League Pass",
  "MLB.TV",
  "FOX One",
  "DAZN",
  "MUBI",
  "HiDive",
  "Curiosity Stream",
  "Kanopy",
  "Hoopla",
  "Rakuten Viki",
  "Kocowa",
  "Sling TV Orange",
  "WWE Network",
  "Tennis Channel",
  "WNBA League Pass",
  "Arrow Video Channel",
];
const SERVICE_ORDER = [...POPULAR_SERVICES, ...MORE_SERVICES];

export const subscriptionsRouter = router({
  /**
   * Every subscription service, in `SERVICE_ORDER` and then the provider's order, with
   * whether the signed-in person says they have it. Null when the list is not known yet because the provider could not be reached.
   */
  services: protectedProcedure.query(async ({ ctx }) => {
    if (!(await ensureServiceList(ctx.db))) return null;

    const services = await ctx.db
      .select({
        id: streamingServices.id,
        name: streamingServices.name,
        logoUrl: streamingServices.logoUrl,
        subscribed: sql<boolean>`${userSubscriptions.id} is not null`,
      })
      .from(streamingServices)
      .leftJoin(
        userSubscriptions,
        and(
          eq(userSubscriptions.serviceId, streamingServices.id),
          eq(userSubscriptions.userId, ctx.session.user.id),
        ),
      )
      .where(and(eq(streamingServices.subscription, true), isNotNull(streamingServices.rank)))
      .orderBy(asc(streamingServices.rank));
    // A sort keeps the order of equals, so everything not named stays in the provider's order.
    const place = (name: string) => {
      const index = SERVICE_ORDER.indexOf(name);
      return index === -1 ? SERVICE_ORDER.length : index;
    };
    return services.sort((a, b) => place(a.name) - place(b.name));
  }),

  /**
   * The services the signed-in person says they have, most widely used first. Reads only what
   * is stored, so it is safe on pages that must not reach a provider.
   */
  mine: protectedProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        id: streamingServices.id,
        name: streamingServices.name,
        logoUrl: streamingServices.logoUrl,
      })
      .from(userSubscriptions)
      .innerJoin(streamingServices, eq(streamingServices.id, userSubscriptions.serviceId))
      .where(eq(userSubscriptions.userId, ctx.session.user.id))
      .orderBy(asc(streamingServices.rank), asc(streamingServices.name)),
  ),

  /** Says the signed-in person has, or no longer has, a subscription. */
  set: protectedProcedure
    .input(z.object({ serviceId: z.uuid(), subscribed: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      if (!input.subscribed) {
        await ctx.db
          .delete(userSubscriptions)
          .where(
            and(
              eq(userSubscriptions.userId, userId),
              eq(userSubscriptions.serviceId, input.serviceId),
            ),
          );
        return;
      }

      const [service] = await ctx.db
        .select({ id: streamingServices.id })
        .from(streamingServices)
        .where(
          and(eq(streamingServices.id, input.serviceId), eq(streamingServices.subscription, true)),
        );
      if (!service) throw new TRPCError({ code: "NOT_FOUND" });
      await ctx.db
        .insert(userSubscriptions)
        .values({ userId, serviceId: service.id })
        .onConflictDoNothing();
    }),
});
