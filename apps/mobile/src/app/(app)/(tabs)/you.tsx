import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Linking, Pressable, Share, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { useTRPC } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { API_URL } from "@/lib/config";
import { RADIUS, useTheme } from "@/lib/theme";

const WEB_LINKS = [
  { label: "Lists", path: "/lists" },
  { label: "Clubs", path: "/clubs" },
  { label: "Youniverses", path: "/youniverses" },
  { label: "Calendar", path: "/calendar" },
  { label: "Settings", path: "/settings" },
] as const;

export default function You() {
  const trpc = useTRPC();
  const theme = useTheme();
  const queryClient = useQueryClient();
  const shell = useQuery(trpc.home.shell.queryOptions());
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState(false);

  const username = shell.data?.username;
  const share = () => Share.share({ url: `${API_URL}/u/${username}` }).catch(() => undefined);

  const signOut = async () => {
    setLeaving(true);
    setProblem(false);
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
              onPress={() => void Linking.openURL(`${API_URL}${item.path}`)}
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
      <Button label="Sign out" busy={leaving} onPress={signOut} />
      {problem && (
        <Text kind="small" tone="warn" accessibilityRole="alert">
          Couldn't sign out. Try again.
        </Text>
      )}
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
});
