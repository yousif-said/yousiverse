import { TRPCError } from "@trpc/server";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { appRouter, createTRPCContext, SUSPENDED_MESSAGE } from "@yousiverse/api";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { makeQueryClient } from "./query-client";

export const getQueryClient = cache(makeQueryClient);

export const getContext = cache(async () =>
  createTRPCContext({ headers: await headers(), later: after }),
);

export const trpc = createTRPCOptionsProxy({
  ctx: getContext,
  router: appRouter,
  queryClient: getQueryClient,
});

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
    if (error instanceof TRPCError && error.message === SUSPENDED_MESSAGE) redirect("/suspended");
    if (
      error instanceof TRPCError &&
      (error.code === "NOT_FOUND" || error.code === "BAD_REQUEST")
    ) {
      notFound();
    }
    throw error;
  }
}
