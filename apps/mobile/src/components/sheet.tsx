import type { ReactNode } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { GUTTER, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
};

/** A sheet that rises over the screen to ask for a choice. Swiping it down cancels. */
export function Sheet({ open, onClose, title, description, children }: Props) {
  const theme = useTheme();
  return (
    <Modal
      visible={open}
      onRequestClose={onClose}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <View style={[styles.sheet, { backgroundColor: theme.bg }]}>
        <View style={styles.head}>
          <Text kind="heading" accessibilityRole="header">
            {title}
          </Text>
          {description && <Text tone="fg2">{description}</Text>}
        </View>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, padding: GUTTER, paddingTop: 28, gap: 24 },
  head: { gap: 8 },
});
