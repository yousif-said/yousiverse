import * as Sentry from "@sentry/nextjs";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter, createTRPCContext } from "@yousiverse/api";
import { after } from "next/server";
import { isFault } from "@/lib/error-reports";
import { MAX_BATCH_SIZE } from "@/trpc/batch";

const handler = (req: Request) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,

    maxBatchSize: MAX_BATCH_SIZE,
    createContext: ({ resHeaders }) =>
      createTRPCContext({ headers: req.headers, resHeaders, later: after }),

    onError: ({ error, path }) => {
      if (isFault(error.code)) Sentry.captureException(error, { tags: { procedure: path } });
    },
  });

export { handler as GET, handler as POST };
