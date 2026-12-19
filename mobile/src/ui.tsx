import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { colors, fontSize, radius, spacing, toneColors, type StatusTone } from "./theme";

type ButtonVariant = "primary" | "secondary" | "link" | "danger-link";

type ButtonProps = {
  label: string;
  onPress: () => void;
  testID: string;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, testID, variant = "primary", loading = false, disabled = false, style }: ButtonProps) {
  const inactive = disabled || loading;
  const isLink = variant === "link" || variant === "danger-link";
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={testID}
      accessibilityHint={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        isLink ? styles.link : styles.button,
        variant === "primary" ? styles.primary : null,
        variant === "secondary" ? styles.secondary : null,
        inactive && !loading ? styles.disabled : null,
        pressed ? styles.pressed : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? colors.white : colors.brand} />
      ) : (
        <Text
          style={[
            styles.label,
            variant === "primary" ? styles.primaryLabel : null,
            variant === "secondary" ? styles.secondaryLabel : null,
            variant === "link" ? styles.linkLabel : null,
            variant === "danger-link" ? styles.dangerLabel : null,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  );
}

export function Badge({ label, tone, testID }: { label: string; tone: StatusTone; testID?: string }) {
  const palette = toneColors[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]} testID={testID} accessibilityLabel={testID}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function Dot({ tone }: { tone: StatusTone }) {
  return <View style={[styles.dot, { backgroundColor: toneColors[tone].fg }]} />;
}

export function Banner({ text, tone, testID }: { text: string; tone: StatusTone; testID?: string }) {
  const palette = toneColors[tone];
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.fg }]} testID={testID} accessibilityLabel={testID}>
      <Text style={[styles.bannerText, { color: palette.fg }]}>{text}</Text>
    </View>
  );
}

export function Sheet({
  visible,
  onClose,
  children,
  testID,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="sheet-backdrop" />
        <View style={styles.sheet} testID={testID}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  primary: { backgroundColor: colors.brand },
  secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  link: { paddingVertical: spacing.sm, alignItems: "center" },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  label: { fontSize: fontSize.md, fontWeight: "700" },
  primaryLabel: { color: colors.white },
  secondaryLabel: { color: colors.text },
  linkLabel: { color: colors.brand, fontSize: fontSize.sm },
  dangerLabel: { color: colors.red, fontSize: fontSize.sm, fontWeight: "600" },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  badgeText: { fontSize: fontSize.xs, fontWeight: "700" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  banner: { borderRadius: radius.md, borderWidth: 1, padding: spacing.md },
  bannerText: { fontSize: fontSize.sm, fontWeight: "600" },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay },
  backdrop: { flex: 1 },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
});
