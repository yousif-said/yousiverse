import { TRPCError } from "@trpc/server";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { appRouter, createTRPCContext } from "@yousiverse/api";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { makeQueryClient } from "./query-client";

export const getQueryClient = cache(makeQueryClient);

/**
 * One context for a whole page render. A page calls many procedures, and without this each of
 * them would look the session up again.
 */
export const getContext = cache(async () => createTRPCContext({ headers: await headers() }));

/** tRPC for Server Components: calls procedures directly, with no HTTP round trip. */
export const trpc = createTRPCOptionsProxy({
  ctx: getContext,
  router: appRouter,
  queryClient: getQueryClient,
});

/**
 * For pages built around one record: shows the not-found page when the API has no such record.
 * Given `signInReturnTo` (title pages), a record only a signed-in person may fetch sends the
 * visitor to sign in and back.
 */
export async function orNotFound<Data>(
  query: Promise<Data>,
  signInReturnTo?: string,
): Promise<Data> {
  try {
    return await query;
  } catch (error) {
    if (signInReturnTo && error instanceof TRPCError && error.code === "UNAUTHORIZED") {
      redirect(`/sign-in?next=${encodeURIComponent(signInReturnTo)}`);
    }
    if (
      error instanceof TRPCError &&
      (error.code === "NOT_FOUND" || error.code === "BAD_REQUEST")
    ) {
      notFound();
    }
    throw error;
  }
}
