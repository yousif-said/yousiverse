import { TRPCClientError } from "@trpc/client";

export function problemFrom(error: unknown, otherwise: string): string {
  if (!(error instanceof TRPCClientError)) return otherwise;
  const code = error.data?.code;

  const explained =
    code === "PRECONDITION_FAILED" || (code === "BAD_REQUEST" && !error.message.startsWith("["));
  return explained ? error.message : otherwise;
}
