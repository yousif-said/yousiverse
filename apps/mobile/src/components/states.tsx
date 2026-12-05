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

/** A screen or a part of one that could not be loaded, with the one way forward. */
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
