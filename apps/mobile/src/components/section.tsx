import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./text";

/** A headed group of rows. `count` sits beside the heading as a measurement. */
export function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, paddingBottom: 8 }}>
        <Text kind="heading" accessibilityRole="header">
          {title}
        </Text>
        {count !== undefined && (
          <Text kind="mono" tone="fg3">
            {count}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}
