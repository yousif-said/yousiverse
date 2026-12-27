import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink, httpLink, splitLink } from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import type { AppRouter } from "@yousiverse/api";
import * as Network from "expo-network";
import { type ReactNode, useEffect, useState } from "react";
import { AppState } from "react-native";
import { authClient } from "./auth-client";
import { API_URL } from "./config";

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

const MAX_BATCH_SIZE = 10;
const ALONE = new Set(["catalog.search", "recommendations.like"]);

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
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

const linkOptions = {
  url: `${API_URL}/api/trpc`,
  async headers() {
    const cookie = await authClient.getCookie();
    return cookie ? { cookie } : {};
  },
  fetch: (url: RequestInfo | URL, options?: RequestInit) =>
    fetch(url, { ...options, credentials: "omit" }),
};

onlineManager.setEventListener((setOnline) => {
  const listening = Network.addNetworkStateListener((state) =>
    setOnline(state.isConnected ?? true),
  );
  return () => listening.remove();
});

export function ApiProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links: [
        splitLink({
          condition: (op) => ALONE.has(op.path),
          true: httpLink(linkOptions),
          false: httpBatchLink({ ...linkOptions, maxItems: MAX_BATCH_SIZE }),
        }),
      ],
    }),
  );
  useEffect(() => {
    const listening = AppState.addEventListener("change", (state) =>
      focusManager.setFocused(state === "active"),
    );
    return () => listening.remove();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}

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
