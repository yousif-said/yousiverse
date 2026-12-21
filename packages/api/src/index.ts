import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "./root";

export { appleTeamId, contactEmail, iosBundleId } from "./env";
export { type AppRouter, appRouter } from "./root";
export { createTRPCContext } from "./trpc";

export type RouterOutputs = inferRouterOutputs<AppRouter>;
