import { useEffect, type ReactNode } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { tiempo } from "../tema";
import { ease } from "./motion";

const RISE = 18;

type RiseProps = { index: number; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string };

/**
 * Entrance of a screen block (rise 18 + fade, staggered by `index`) driven by an animated style instead of an
 * `entering` layout animation, so content that changes size while the block enters keeps its layout in sync.
 */
export function Rise({ index, children, style, testID }: RiseProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        index * tiempo.escalon,
        withTiming(1, { duration: tiempo.entrada, easing: ease, reduceMotion: ReduceMotion.System }),
        ReduceMotion.System,
      ),
    );
  }, [index, progress]);

  const riseStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * RISE }],
  }));

  return (
    <Animated.View style={[style, riseStyle]} testID={testID}>
      {children}
    </Animated.View>
  );
}
