import { TRPCError } from "@trpc/server";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { appRouter, createTRPCContext } from "@yousiverse/api";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { makeQueryClient } from "./query-client";

export const getQueryClient = cache(makeQueryClient);

/**
 * One context for a whole page render. A page calls many procedures, and without this each of
 * them would look the session up again.
 */
export const getContext = cache(async () =>
  createTRPCContext({ headers: await headers(), later: after }),
);

/** tRPC for Server Components: calls procedures directly, with no HTTP round trip. */
export const trpc = createTRPCOptionsProxy({
  ctx: getContext,
  router: appRouter,
  queryClient: getQueryClient,
});

/**
 * For pages built around one record: shows the not-found page when the API has no such record.
 * Nothing is read without an account, so a visitor who is not signed in is sent to sign in and
 * back to `signInReturnTo`, the page's own address.
 */
export async function orNotFound<Data>(
  query: Promise<Data>,
  signInReturnTo: string,
): Promise<Data> {
  try {
    return await query;
  } catch (error) {
    if (error instanceof TRPCError && error.code === "UNAUTHORIZED") {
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
