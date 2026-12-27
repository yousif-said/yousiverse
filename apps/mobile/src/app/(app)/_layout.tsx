import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { Failed, Loading } from "@/components/states";
import { Suspended } from "@/components/suspended";
import { useTRPC } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { getPushToken } from "@/lib/push";
import { routeFromPush } from "@/lib/route-from-push";
import { useTheme } from "@/lib/theme";

export default function AppLayout() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const theme = useTheme();
  const shell = useQuery(trpc.home.shell.queryOptions());
  const { mutate: registerPush } = useMutation(trpc.push.register.mutationOptions());

  const signedOut = shell.error?.data?.code === "UNAUTHORIZED";
  useEffect(() => {
    if (!signedOut) return;
    queryClient.clear();
    void authClient.signOut();
  }, [signedOut, queryClient]);

  const ready = Boolean(shell.data && !shell.data.needsSetup);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void getPushToken().then((token) => {
      if (active && token && Platform.OS === "ios") {
        registerPush({ token, platform: "ios" });
      }
    });
    return () => {
      active = false;
    };
  }, [ready, registerPush]);

  const opened = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !opened) return;
    Notifications.clearLastNotificationResponse();
    const target = routeFromPush(opened.notification.request.content.data);
    if (target) router.push(target);
  }, [ready, opened, router]);

  if (shell.isPending || signedOut) return <Loading />;
  // Everyone may ask for this, so being refused it can only mean the account is suspended.
  if (shell.error?.data?.code === "FORBIDDEN") {
    return <Suspended onRefresh={shell.refetch} />;
  }
  if (!shell.data) {
    return <Failed message="Couldn't reach Yousiverse" onRetry={() => shell.refetch()} />;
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
        <Stack.Screen name="creators/[kind]/[id]" options={{ title: "" }} />
        <Stack.Screen name="calendar" options={{ title: "" }} />
        <Stack.Screen name="lists/index" options={{ title: "" }} />
        <Stack.Screen name="lists/[id]" options={{ title: "" }} />
        <Stack.Screen name="clubs/index" options={{ title: "" }} />
        <Stack.Screen name="clubs/[id]/index" options={{ title: "" }} />
        <Stack.Screen name="clubs/[id]/discussions/[threadId]" options={{ title: "" }} />
        <Stack.Screen name="credits" options={{ title: "" }} />
        <Stack.Screen name="movies/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="tv/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="games/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="books/[id]" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
