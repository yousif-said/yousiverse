import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "./root";

export { appleTeamId, contactEmail, iosBundleId } from "./env";
export { type AppRouter, appRouter } from "./root";
export { createTRPCContext, SUSPENDED_MESSAGE } from "./trpc";

export type RouterOutputs = inferRouterOutputs<AppRouter>;
export type RouterInputs = inferRouterInputs<AppRouter>;
