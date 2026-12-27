import type { ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { GUTTER, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
};

export function Sheet({ open, onClose, title, description, children }: Props) {
  const theme = useTheme();
  return (
    <Modal
      visible={open}
      onRequestClose={onClose}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <ScrollView
        style={{ backgroundColor: theme.bg }}
        contentContainerStyle={styles.sheet}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.head}>
          <Text kind="heading" accessibilityRole="header">
            {title}
          </Text>
          {description && <Text tone="fg2">{description}</Text>}
        </View>
        {children}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: GUTTER, paddingTop: 28, gap: 24 },
  head: { gap: 8 },
});
