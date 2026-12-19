import { useEffect } from "react";
import Animated, { ReduceMotion, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, Rect } from "react-native-svg";

import { color } from "../tema";
import { ease } from "./motion";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const COIN_REST = 21;
const COIN_START = -12;
const DROP_MS = 900;

let coinDropped = false;

export function Logo({ size = 40 }: { size?: number }) {
  const reduceMotion = useReducedMotion();
  const shouldDrop = !coinDropped && !reduceMotion;
  const cy = useSharedValue(shouldDrop ? COIN_START : COIN_REST);

  useEffect(() => {
    if (!shouldDrop) return;
    coinDropped = true;
    cy.set(withTiming(COIN_REST, { duration: DROP_MS, easing: ease, reduceMotion: ReduceMotion.System }));
  }, [cy, shouldDrop]);

  const coinProps = useAnimatedProps(() => ({ cy: cy.value }));

  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessible={false}>
      <Defs>
        <ClipPath id="slot">
          <Rect width="40" height="25" />
        </ClipPath>
      </Defs>
      <Rect width="40" height="40" rx="12" fill={color.indigo} />
      <AnimatedCircle cx="20" r="9.5" fill={color.lime} clipPath="url(#slot)" animatedProps={coinProps} />
      <Rect x="7" y="25" width="26" height="3.6" rx="1.8" fill={color.paper} />
    </Svg>
  );
}
