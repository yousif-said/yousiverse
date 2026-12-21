import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const FULL = 360;
const TILT = 57;

export function Logo({ size = 48 }: { size?: number }) {
  const rx = useSharedValue(TILT);
  const ry = useSharedValue(TILT);

  useEffect(() => {
    rx.value = withRepeat(
      withTiming(TILT + FULL, { duration: 14000, easing: Easing.linear }),
      -1,
      false,
    );
    ry.value = withRepeat(
      withTiming(TILT + FULL, { duration: 18000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [rx, ry]);

  const horizStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 360 }, { rotateX: `${rx.value}deg` }],
  }));

  const vertStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 360 }, { rotateY: `${ry.value}deg` }],
  }));

  const ring = Math.max(1.5, size * 0.036);
  const glow = Math.max(4, size * 0.14);

  return (
    <View accessible={false} style={[styles.stage, { width: size, height: size }]}>
      <Animated.View
        style={[
          styles.disc,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: ring,
            borderTopColor: "rgba(255, 79, 109, 0.92)",
            borderRightColor: "rgba(96, 179, 255, 0.92)",
            borderBottomColor: "rgba(116, 240, 198, 0.88)",
            borderLeftColor: "rgba(255, 196, 107, 0.94)",
            shadowColor: "#8cb8ff",
            shadowRadius: glow,
          },
          horizStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.disc,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: ring,
            borderTopColor: "rgba(208, 75, 224, 0.9)",
            borderRightColor: "rgba(96, 179, 255, 0.9)",
            borderBottomColor: "rgba(255, 212, 112, 0.9)",
            borderLeftColor: "rgba(255, 92, 92, 0.92)",
            shadowColor: "#ff9b7a",
            shadowRadius: glow,
          },
          vertStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  disc: {
    position: "absolute",
    backgroundColor: "rgba(18, 20, 28, 0.22)",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
  },
});
