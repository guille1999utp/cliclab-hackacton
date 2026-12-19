import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fontSize, radius, spacing } from "./theme";

type ToastTone = "neutral" | "error";

type ToastState = { id: number; message: string; tone: ToastTone };

type ToastApi = { show: (message: string, tone?: ToastTone) => void };

const ToastContext = createContext<ToastApi>({ show: () => undefined });

const VISIBLE_MS = 3500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();

  const show = useCallback((message: string, tone: ToastTone = "neutral") => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (toast === null) return;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => {
        setToast((current) => (current?.id === toast.id ? null : current));
      });
    }, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, opacity]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      <View style={styles.root}>
        {children}
        {toast !== null ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.toast, { bottom: insets.bottom + spacing.xl, opacity }, toast.tone === "error" ? styles.error : null]}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            accessibilityLabel={toast.message}
            testID="toast"
          >
            <Text style={styles.text}>{toast.message}</Text>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export const useToast = (): ToastApi => useContext(ToastContext);

const styles = StyleSheet.create({
  root: { flex: 1 },
  toast: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.text,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    elevation: 6,
  },
  error: { backgroundColor: colors.red },
  text: { color: colors.white, fontSize: fontSize.sm, fontWeight: "600", textAlign: "center" },
});
