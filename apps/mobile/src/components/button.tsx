import { ActivityIndicator, Pressable, type PressableProps, StyleSheet } from "react-native";
import { RADIUS, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = Omit<PressableProps, "children" | "style"> & {
  label: string;
  /** Primary is ink on ivory; soft sits on the surface. */
  kind?: "primary" | "soft";
  busy?: boolean;
  /** A chosen one among several, like a library status. */
  selected?: boolean;
};

export function Button({
  label,
  kind = "soft",
  busy = false,
  selected,
  disabled,
  ...props
}: Props) {
  const theme = useTheme();
  const filled = kind === "primary" || selected;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy, selected }}
      disabled={disabled || busy}
      {...props}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: filled ? theme.fg : theme.surface2 },
        (pressed || disabled) && styles.dim,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={filled ? theme.bg : theme.fg} />
      ) : (
        <Text kind="title" style={{ color: filled ? theme.bg : theme.fg }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  dim: { opacity: 0.6 },
});
