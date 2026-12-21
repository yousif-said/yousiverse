import { pushTokens } from "@yousiverse/db/schema";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, router } from "../trpc";

export const pushRouter = router({
  register: protectedProcedure
    .input(
      z.object({
        token: z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/),
        platform: z.enum(["ios", "android"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const now = new Date();
      await ctx.db
        .insert(pushTokens)
        .values({
          token: input.token,
          userId: ctx.session.user.id,
          platform: input.platform,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: pushTokens.token,
          set: { userId: ctx.session.user.id, platform: input.platform, updatedAt: now },
        });
    }),

  unregister: protectedProcedure
    .input(z.object({ token: z.string().min(1).max(255) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(pushTokens)
        .where(and(eq(pushTokens.token, input.token), eq(pushTokens.userId, ctx.session.user.id)));
    }),
});
