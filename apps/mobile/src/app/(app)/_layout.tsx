import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { Failed, Loading } from "@/components/states";
import { useTRPC } from "@/lib/api";
import { useTheme } from "@/lib/theme";

/**
 * Everything behind sign-in. Someone new gives a first name and chooses a username before any
 * other screen is shown, as on the web.
 */
export default function AppLayout() {
  const trpc = useTRPC();
  const theme = useTheme();
  const shell = useQuery(trpc.home.shell.queryOptions());

  if (shell.isPending) return <Loading />;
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
