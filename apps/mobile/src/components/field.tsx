import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import { FONT, RADIUS, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = TextInputProps & { label: string; hint?: string };

export function Field({ label, hint, style, ...props }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text kind="label" tone="fg2">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={theme.fg3}
        {...props}
        style={[
          styles.input,
          props.multiline && styles.tall,
          { color: theme.fg, borderColor: theme.lineStrong, backgroundColor: theme.surface },
          style,
        ]}
      />
      {hint && (
        <Text kind="small" tone="fg3">
          {hint}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    fontFamily: FONT.sans,
    fontSize: 16,
  },
  tall: { minHeight: 110, paddingVertical: 12, textAlignVertical: "top" },
});
