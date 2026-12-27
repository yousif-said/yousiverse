import { formatRating, MAX_RATING } from "@yousiverse/api/words";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { nudged, ratingAt } from "@/lib/rating";
import { FONT, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = {
  /** Null until the person sets one: nothing is rated by leaving the control alone. */
  value: number | null;
  onChange: (value: number) => void;
};

const STEP = 4;
const FIRST_STOP = 28;

export function RatingControl({ value, onChange }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const nudge = (by: number) => onChange(value === null ? FIRST_STOP : nudged(value, by));
  const follow = (position: number) => onChange(ratingAt(position, width));

  return (
    <View style={styles.control}>
      <Text style={[styles.number, { color: theme.fg }]} accessible={false}>
        {value === null ? "–" : formatRating(value)}
        <Text kind="mono" tone="fg3">
          {" "}
          / 10
        </Text>
      </Text>
      <View style={styles.line}>
        <Step label="Lower by a quarter" sign="−" onPress={() => nudge(-1)} />
        <View
          style={styles.track}
          pointerEvents="box-only"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(event) => follow(event.nativeEvent.locationX)}
          onResponderMove={(event) => follow(event.nativeEvent.locationX)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Your rating"
          accessibilityValue={{
            text: value === null ? "Not rated" : `${formatRating(value)} out of 10`,
          }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(event) =>
            nudge(event.nativeEvent.actionName === "increment" ? STEP : -STEP)
          }
        >
          <View style={[styles.rail, { backgroundColor: theme.surface2 }]}>
            <View
              style={[
                styles.fill,
                { backgroundColor: theme.fg, width: `${((value ?? 0) / MAX_RATING) * 100}%` },
              ]}
            />
          </View>
        </View>
        <Step label="Raise by a quarter" sign="+" onPress={() => nudge(1)} />
      </View>
    </View>
  );
}

function Step({ label, sign, onPress }: { label: string; sign: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: theme.surface2 },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text kind="title">{sign}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  control: { gap: 18, alignItems: "center" },
  number: { fontFamily: FONT.display, fontSize: 64, lineHeight: 70 },
  line: { flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch" },
  track: { flex: 1, height: 44, justifyContent: "center" },
  rail: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8 },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
