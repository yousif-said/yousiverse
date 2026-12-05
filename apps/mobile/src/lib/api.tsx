import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import type { AppRouter } from "@yousiverse/api";
import { type ReactNode, useState } from "react";
import { authClient } from "./auth-client";
import { API_URL } from "./config";

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

/** Calls sent together in one request. The server refuses more than 20 (`MAX_BATCH_SIZE`). */
const MAX_BATCH_SIZE = 10;

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A refusal the API meant (not signed in, not found) will not change on a second try.
        retry: (failures, error) => failures < 2 && !isRefusal(error),
      },
    },
  });
}

const REFUSALS = new Set(["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "BAD_REQUEST", "CONFLICT"]);

function isRefusal(error: unknown): boolean {
  const code = (error as { data?: { code?: string } } | null)?.data?.code;
  return code !== undefined && REFUSALS.has(code);
}

/** The typed API, with the session cookie from the keychain on every request. */
export function ApiProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links: [
        httpBatchLink({
          url: `${API_URL}/api/trpc`,
          maxItems: MAX_BATCH_SIZE,
          async headers() {
            const cookie = await authClient.getCookie();
            return cookie ? { cookie } : {};
          },
          // The cookie is set above; letting the system add its own would send two.
          fetch: (url, options) => fetch(url, { ...options, credentials: "omit" }),
        }),
      ],
    }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}

/** What to tell a person when a call failed: the API's own words when it meant the refusal. */
export function messageOf(error: unknown, otherwise: string): string {
  if (
    isRefusal(error) ||
    (error as { data?: { code?: string } })?.data?.code === "PRECONDITION_FAILED"
  ) {
    const message = (error as { message?: string }).message;
    if (message && !message.startsWith("[")) return message;
  }
  return otherwise;
}
