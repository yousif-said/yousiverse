import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, Share, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useTRPC } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { API_URL } from "@/lib/config";
import { clearActivePushToken, getActivePushToken } from "@/lib/push";
import { RADIUS, useTheme } from "@/lib/theme";

const WEB_LINKS = [
  { label: "Lists", path: "/lists" },
  { label: "Clubs", path: "/clubs" },
  { label: "Youniverses", path: "/youniverses" },
  { label: "Calendar", path: "/calendar" },
  { label: "Settings", path: "/settings" },
] as const;

const LEGAL_LINKS = [
  { label: "Privacy", path: "/privacy" },
  { label: "Terms", path: "/terms" },
] as const;

const CONFIRM_WORD = "delete";

export default function You() {
  const trpc = useTRPC();
  const theme = useTheme();
  const queryClient = useQueryClient();
  const shell = useQuery(trpc.home.shell.queryOptions());
  const unregisterPush = useMutation(trpc.push.unregister.mutationOptions());
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleteProblem, setDeleteProblem] = useState(false);

  const username = shell.data?.username;
  const share = () => Share.share({ url: `${API_URL}/u/${username}` }).catch(() => undefined);
  const openWeb = (path: string) => void WebBrowser.openBrowserAsync(`${API_URL}${path}`);

  const deleteAccount = useMutation(
    trpc.profiles.deleteAccount.mutationOptions({
      onSuccess: async () => {
        clearActivePushToken();
        setDeleteOpen(false);
        await authClient.signOut();
        queryClient.clear();
      },
      onError: () => setDeleteProblem(true),
    }),
  );

  const signOut = async () => {
    setLeaving(true);
    setProblem(false);
    const token = getActivePushToken();
    if (token) {
      await unregisterPush.mutateAsync({ token }).catch(() => undefined);
      clearActivePushToken();
    }
    const { error } = await authClient.signOut();
    setLeaving(false);
    if (error) {
      setProblem(true);
      return;
    }
    queryClient.clear();
  };

  return (
    <Screen title={shell.data?.name || "You"}>
      {username && (
        <Text kind="mono" tone="fg2">
          @{username}
        </Text>
      )}
      {username && <Button label="Share profile" onPress={share} />}
      <Section title="On the web">
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          {WEB_LINKS.map((item, idx) => (
            <Pressable
              key={item.path}
              accessibilityRole="link"
              onPress={() => openWeb(item.path)}
              style={({ pressed }) => [
                styles.linkRow,
                idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line },
                pressed && { backgroundColor: theme.surface2 },
              ]}
            >
              <Text kind="title">{item.label}</Text>
              <Text kind="mono" tone="fg3">
                ↗
              </Text>
            </Pressable>
          ))}
        </View>
      </Section>
      <Section title="About">
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <Link href="/credits" asChild>
            <Pressable
              accessibilityRole="link"
              style={({ pressed }) => [
                styles.linkRow,
                pressed && { backgroundColor: theme.surface2 },
              ]}
            >
              <Text kind="title">Credits</Text>
              <Text kind="mono" tone="fg3">
                ›
              </Text>
            </Pressable>
          </Link>
          {LEGAL_LINKS.map((item) => (
            <Pressable
              key={item.path}
              accessibilityRole="link"
              onPress={() => openWeb(item.path)}
              style={({ pressed }) => [
                styles.linkRow,
                { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line },
                pressed && { backgroundColor: theme.surface2 },
              ]}
            >
              <Text kind="title">{item.label}</Text>
              <Text kind="mono" tone="fg3">
                ↗
              </Text>
            </Pressable>
          ))}
        </View>
      </Section>
      <Button label="Sign out" busy={leaving} onPress={signOut} />
      {problem && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          Couldn't sign out. Try again.
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setTyped("");
          setDeleteProblem(false);
          setDeleteOpen(true);
        }}
        style={styles.dangerBtn}
      >
        <Text kind="small" tone="warn">
          Delete account
        </Text>
      </Pressable>

      <Sheet
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account?"
        description="This permanently deletes your library, ratings, reviews, lists, alerts, and follows. This can't be undone."
      >
        <View style={styles.sheetBody}>
          <Field
            label={`Type “${CONFIRM_WORD}” to confirm`}
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {deleteProblem && (
            <Text kind="small" tone="warn" accessibilityRole="alert">
              Your account couldn't be deleted. Try again.
            </Text>
          )}
          <View style={styles.ends}>
            <Button label="Cancel" onPress={() => setDeleteOpen(false)} />
            <Button
              label="Delete"
              kind="primary"
              busy={deleteAccount.isPending}
              disabled={typed.trim().toLowerCase() !== CONFIRM_WORD}
              onPress={() => {
                setDeleteProblem(false);
                deleteAccount.mutate();
              }}
            />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dangerBtn: { alignSelf: "center", paddingVertical: 8, paddingHorizontal: 12 },
  sheetBody: { gap: 16 },
  ends: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
});
