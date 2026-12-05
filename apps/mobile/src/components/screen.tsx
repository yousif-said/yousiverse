import type { ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GUTTER, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = {
  title: string;
  /** Pulling down asks again. */
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
};

/** A tab's screen: its name set large, then what it holds, scrolling under the tab bar. */
export function Screen({ title, refreshing = false, onRefresh, children }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        onRefresh && (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.fg2} />
        )
      }
    >
      <Text kind="display" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: GUTTER, paddingBottom: 32, gap: 18 },
});
