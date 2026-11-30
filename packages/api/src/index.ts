import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "./root";

export { contactEmail } from "./env";
export { type AppRouter, appRouter } from "./root";
export { createTRPCContext } from "./trpc";

export type RouterOutputs = inferRouterOutputs<AppRouter>;
