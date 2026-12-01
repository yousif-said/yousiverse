import * as Sentry from "@sentry/nextjs";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter, createTRPCContext } from "@yousiverse/api";
import { isFault } from "@/lib/error-reports";

const handler = (req: Request) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => createTRPCContext({ headers: req.headers }),
    // tRPC answers a failed call itself, so nothing is thrown for Next to report. Only the
    // procedure's name goes along: its input could hold what someone wrote.
    onError: ({ error, path }) => {
      if (isFault(error.code)) Sentry.captureException(error, { tags: { procedure: path } });
    },
  });

export { handler as GET, handler as POST };
