import { useEffect, useState, type ComponentRef, type RefObject } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { color, espacio, radio, tipo } from "../tema";

const SHAKE_OFFSET = 6;
const SHAKE_STEP_MS = 35;

type CodeInputProps = {
  value: string;
  length: number;
  onChangeText: (next: string) => void;
  hasError: boolean;
  shakeKey: number;
  editable: boolean;
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>;
  label: string;
};

export function CodeInput({ value, length, onChangeText, hasError, shakeKey, editable, inputRef, label }: CodeInputProps) {
  const [focused, setFocused] = useState(false);
  const offset = useSharedValue(0);

  useEffect(() => {
    if (shakeKey === 0) return;
    const step = (to: number) => withTiming(to, { duration: SHAKE_STEP_MS, reduceMotion: ReduceMotion.System });
    offset.set(
      withSequence(
        step(SHAKE_OFFSET),
        step(-SHAKE_OFFSET),
        step(SHAKE_OFFSET),
        step(-SHAKE_OFFSET),
        step(SHAKE_OFFSET),
        step(-SHAKE_OFFSET),
        step(SHAKE_OFFSET),
        step(0),
      ),
    );
  }, [shakeKey, offset]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <Animated.View style={[styles.row, shakeStyle]}>
      {Array.from({ length }, (_, index) => {
        const isActive = focused && !hasError && index === activeIndex;
        return (
          <View
            key={index}
            style={[styles.box, isActive ? styles.active : null, hasError ? styles.error : null]}
            importantForAccessibility="no-hide-descendants"
          >
            <Text style={styles.digit} maxFontSizeMultiplier={1.3}>
              {value[index] ?? ""}
            </Text>
          </View>
        );
      })}
      <TextInput
        ref={inputRef}
        testID="pair-code"
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={length}
        autoFocus
        editable={editable}
        caretHidden
        contextMenuHidden={false}
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        style={styles.input}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: espacio.s },
  box: {
    flex: 1,
    height: 60,
    borderRadius: radio.campo,
    backgroundColor: color.card,
    borderWidth: 1.5,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
  },
  active: { borderWidth: 2, borderColor: color.indigo },
  error: { borderWidth: 2, borderColor: color.danger },
  digit: { ...tipo.titulo, fontVariant: ["tabular-nums"] },
  input: { ...StyleSheet.absoluteFill, opacity: 0.02, color: color.card },
});
