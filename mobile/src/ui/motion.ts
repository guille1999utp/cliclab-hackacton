import * as Haptics from "expo-haptics";
import { Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion } from "react-native-reanimated";

import { curva, tiempo } from "../tema";

export const ease = Easing.bezier(...curva);

const RISE = 18;

export const enter = (index: number) =>
  FadeInDown.duration(tiempo.entrada)
    .delay(index * tiempo.escalon)
    .easing(ease)
    .withInitialValues({ opacity: 0, transform: [{ translateY: RISE }] })
    .reduceMotion(ReduceMotion.System);

export const stateIn = FadeIn.duration(tiempo.estado).easing(ease).reduceMotion(ReduceMotion.System);

export const stateOut = FadeOut.duration(tiempo.estado).easing(ease).reduceMotion(ReduceMotion.System);

export const softHaptic = (): void => {
  void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => undefined);
};
