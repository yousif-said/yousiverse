import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { Failed, Loading } from "@/components/states";
import { useTRPC } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { useTheme } from "@/lib/theme";

/**
 * Everything behind sign-in. Someone new gives a first name and chooses a username before any
 * other screen is shown, as on the web.
 */
export default function AppLayout() {
  const trpc = useTRPC();
  const theme = useTheme();
  const shell = useQuery(trpc.home.shell.queryOptions());

  // The server no longer knows this session (it ended, or was ended elsewhere): back to sign-in.
  const signedOut = shell.error?.data?.code === "UNAUTHORIZED";
  useEffect(() => {
    if (signedOut) void authClient.signOut();
  }, [signedOut]);

  if (shell.isPending || signedOut) return <Loading />;
  if (shell.isError) {
    return (
      <Failed
        message="Yousiverse could not be reached. Check your connection."
        onRetry={() => shell.refetch()}
      />
    );
  }

  const { needsSetup } = shell.data;
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.fg,
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: theme.bg },
      }}
    >
      <Stack.Protected guard={needsSetup}>
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!needsSetup}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="title/[type]/[id]" options={{ title: "" }} />
      </Stack.Protected>
    </Stack>
  );
}
