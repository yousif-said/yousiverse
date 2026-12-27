import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { type ReactNode, useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GUTTER, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = {
  title: string;
  /** Opened from another screen, so it has a bar with a back button above it. */
  pushed?: boolean;
  onRefresh?: () => Promise<unknown>;
  children: ReactNode;
};

/** The spinner turns only for a pull, never for a refresh that starts on its own. */
export function usePullToRefresh(refresh: (() => Promise<unknown>) | undefined) {
  const theme = useTheme();
  const [pulling, setPulling] = useState(false);
  if (!refresh) return undefined;
  return (
    <RefreshControl
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        void refresh().finally(() => setPulling(false));
      }}
      tintColor={theme.fg2}
    />
  );
}

/** Tabs stay open behind one another, so coming back to one asks again for whatever is out of date. */
export function useRefreshOnFocus() {
  const queryClient = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      void queryClient.refetchQueries({ type: "active", stale: true });
    }, [queryClient]),
  );
}

export function Screen({ title, pushed = false, onRefresh, children }: Props) {
  const insets = useSafeAreaInsets();
  const refreshControl = usePullToRefresh(onRefresh);
  useRefreshOnFocus();
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: pushed ? 8 : insets.top + 16 }]}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={refreshControl}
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
