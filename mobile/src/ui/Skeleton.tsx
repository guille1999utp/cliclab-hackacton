import { useEffect } from "react";
import { type DimensionValue } from "react-native";
import Animated, {
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { color, radio } from "../tema";
import { ease } from "./motion";

const PULSE_MS = 900;

type SkeletonProps = { height: number; width?: DimensionValue; rounded?: "campo" | "panel" };

export function Skeleton({ height, width = "100%", rounded = "campo" }: SkeletonProps) {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.55, { duration: PULSE_MS, easing: ease, reduceMotion: ReduceMotion.System }), -1, true));
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[{ height, width, backgroundColor: color.sand, borderRadius: radio[rounded] }, pulse]}
      importantForAccessibility="no-hide-descendants"
    />
  );
}
