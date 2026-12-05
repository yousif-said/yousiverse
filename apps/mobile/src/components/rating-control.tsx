import { formatRating, MAX_RATING } from "@yousiverse/api/words";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { nudged, ratingAt } from "@/lib/rating";
import { FONT, useTheme } from "@/lib/theme";
import { Text } from "./text";

type Props = {
  /** In quarter points, 0 to 40. */
  value: number;
  onChange: (value: number) => void;
};

/** One whole point, for the buttons and for VoiceOver's swipe up and down. */
const STEP = 4;

/**
 * Sets a rating from 0 to 10 in quarter points: drag along the track, or step by a quarter
 * with the buttons. Nothing is stored here; the screen that shows it has the Save button.
 */
export function RatingControl({ value, onChange }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const follow = (position: number) => onChange(ratingAt(position, width));

  return (
    <View style={styles.control}>
      <Text style={[styles.number, { color: theme.fg }]} accessible={false}>
        {formatRating(value)}
        <Text kind="mono" tone="fg3">
          {" "}
          / 10
        </Text>
      </Text>
      <View style={styles.line}>
        <Step label="Lower by a quarter" sign="−" onPress={() => onChange(nudged(value, -1))} />
        <View
          style={styles.track}
          // The track itself takes every touch, so positions are measured from its left edge.
          pointerEvents="box-only"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(event) => follow(event.nativeEvent.locationX)}
          onResponderMove={(event) => follow(event.nativeEvent.locationX)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Your rating"
          accessibilityValue={{ text: `${formatRating(value)} out of 10` }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(event) =>
            onChange(nudged(value, event.nativeEvent.actionName === "increment" ? STEP : -STEP))
          }
        >
          <View style={[styles.rail, { backgroundColor: theme.surface2 }]}>
            <View
              style={[
                styles.fill,
                { backgroundColor: theme.fg, width: `${(value / MAX_RATING) * 100}%` },
              ]}
            />
          </View>
        </View>
        <Step label="Raise by a quarter" sign="+" onPress={() => onChange(nudged(value, 1))} />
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
