import { type Href, Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { RADIUS, useTheme } from "@/lib/theme";
import { Text } from "./text";

export function Card({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      {children}
    </View>
  );
}

type Props = {
  name: string;
  sub?: string | null;
  /** A figure or a sign at the end of the row. */
  end?: string | null;
  href?: Href;
  onPress?: () => void;
  /** Controls of the row's own, for a row that does not open anything. */
  children?: ReactNode;
};

export function Row({ name, sub, end, href, onPress, children }: Props) {
  const theme = useTheme();
  const label = [name, sub, end && /\w/.test(end) && end].filter(Boolean).join(", ");
  const words = (
    <>
      <View style={styles.words} accessible={!href && !onPress} accessibilityLabel={label}>
        <Text kind="title">{name}</Text>
        {sub && (
          <Text kind="small" tone="fg2">
            {sub}
          </Text>
        )}
      </View>
      {end && (
        <Text kind="mono" tone="fg3">
          {end}
        </Text>
      )}
    </>
  );
  const line = [styles.row, { borderColor: theme.line }];
  if (!href && !onPress) {
    return (
      <View style={line}>
        {words}
        {children}
      </View>
    );
  }
  const opens = (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress}>
      {({ pressed }) => <View style={[...line, pressed && { opacity: 0.6 }]}>{words}</View>}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {opens}
    </Link>
  ) : (
    opens
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    marginTop: -StyleSheet.hairlineWidth,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  words: { flex: 1, gap: 2 },
});
