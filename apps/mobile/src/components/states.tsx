import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { Button } from "./button";
import { Text } from "./text";

export function Loading() {
  const theme = useTheme();
  return (
    <View style={styles.center} accessibilityLabel="Loading">
      <ActivityIndicator color={theme.fg2} />
    </View>
  );
}

export function Failed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center} accessibilityRole="alert">
      <Text tone="fg2" style={styles.words}>
        {message}
      </Text>
      <Button label="Try again" onPress={onRetry} />
    </View>
  );
}

type Asked = {
  isError: boolean;
  error: { data?: { code?: string } | null } | null;
  refetch: () => unknown;
};

/** What a screen shows until its query has answered: waiting, not there, or try again. */
export function LoadingOrFailed({ query, what }: { query: Asked; what: string }) {
  if (!query.isError) return <Loading />;
  if (query.error?.data?.code === "NOT_FOUND") return <Empty title="Not found" />;
  return <Failed message={`Couldn't load ${what}`} onRetry={() => query.refetch()} />;
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <View style={styles.center}>
      <Text kind="heading" style={styles.words}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 32 },
  words: { textAlign: "center" },
});
