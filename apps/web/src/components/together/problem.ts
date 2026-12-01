import { TRPCClientError } from "@trpc/client";

/**
 * What to tell someone whose change did not go through: the API's own words when it refused
 * for a reason they can fix (they have no username yet, the list still holds titles of a kind
 * they unticked), otherwise the words given.
 */
export function problemFrom(error: unknown, otherwise: string): string {
  if (!(error instanceof TRPCClientError)) return otherwise;
  const code = error.data?.code;
  // Input that fails validation is a bad request too, and its message is a list of faults as JSON.
  const explained =
    code === "PRECONDITION_FAILED" || (code === "BAD_REQUEST" && !error.message.startsWith("["));
  return explained ? error.message : otherwise;
}
