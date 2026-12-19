import * as Haptics from "expo-haptics";
import { Easing, FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";

import { curva, tiempo } from "../tema";

export const ease = Easing.bezier(...curva);

export const stateIn = FadeIn.duration(tiempo.estado).easing(ease).reduceMotion(ReduceMotion.System);

export const stateOut = FadeOut.duration(tiempo.estado).easing(ease).reduceMotion(ReduceMotion.System);

export const softHaptic = (): void => {
  void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => undefined);
};
