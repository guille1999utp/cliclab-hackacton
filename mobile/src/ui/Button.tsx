import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { color, espacio, radio, tiempo, tipo } from "../tema";
import { Icon, type IconShape } from "./Icon";
import { ease } from "./motion";

export type ButtonVariant = "primary" | "secondary" | "danger" | "quiet";

type ButtonProps = {
  label: string;
  onPress: () => void;
  testID: string;
  variant?: ButtonVariant;
  compact?: boolean;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconShape;
  style?: StyleProp<ViewStyle>;
};

const PRESSED_SCALE = 0.97;

const LOOK: Record<ButtonVariant, { bg: string; fg: string }> = {
  primary: { bg: color.ink, fg: color.paper },
  secondary: { bg: color.sand, fg: color.ink },
  danger: { bg: "transparent", fg: color.danger },
  quiet: { bg: "transparent", fg: color.ink },
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({
  label,
  onPress,
  testID,
  variant = "primary",
  compact = false,
  loading = false,
  disabled = false,
  icon,
  style,
}: ButtonProps) {
  const inactive = disabled || loading;
  const look = LOOK[variant];
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const press = (to: number) => {
    scale.set(withTiming(to, { duration: tiempo.toque, easing: ease }));
  };

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityLabel={testID}
      accessibilityHint={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      onPressIn={() => press(PRESSED_SCALE)}
      onPressOut={() => press(1)}
      style={[
        styles.base,
        compact ? styles.compact : styles.regular,
        { backgroundColor: look.bg },
        inactive && !loading ? styles.disabled : null,
        pressStyle,
        style,
      ]}
    >
      <View style={[styles.content, loading ? styles.hidden : null]}>
        {icon !== undefined ? <Icon icon={icon} tint={look.fg} /> : null}
        <Text style={[tipo.boton, { color: look.fg }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {label}
        </Text>
      </View>
      {loading ? <ActivityIndicator style={styles.spinner} color={look.fg} size="small" /> : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radio.campo,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: espacio.l,
  },
  regular: { minHeight: 56 },
  compact: { minHeight: 48 },
  content: { flexDirection: "row", alignItems: "center", gap: espacio.s },
  hidden: { opacity: 0 },
  spinner: { position: "absolute" },
  disabled: { opacity: 0.45 },
});
