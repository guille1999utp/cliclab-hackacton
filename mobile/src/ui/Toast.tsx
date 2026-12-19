import { AlertCircleIcon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, espacio, radio, tiempo, tipo } from "../tema";
import { Icon } from "./Icon";
import { ease } from "./motion";

type ToastTone = "neutral" | "error";

type ToastState = { id: number; message: string; tone: ToastTone };

type ToastApi = { show: (message: string, tone?: ToastTone) => void };

const ToastContext = createContext<ToastApi>({ show: () => undefined });

const VISIBLE_MS = 3000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const insets = useSafeAreaInsets();

  const show = useCallback((message: string, tone: ToastTone = "neutral") => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (toast === null) return;
    const timer = setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      <View style={styles.root}>
        {children}
        {toast !== null ? (
          <Animated.View
            key={toast.id}
            entering={FadeInUp.duration(tiempo.estado).easing(ease).reduceMotion(ReduceMotion.System)}
            exiting={FadeOutUp.duration(tiempo.estado).easing(ease).reduceMotion(ReduceMotion.System)}
            pointerEvents="none"
            style={[styles.toast, { top: insets.top + espacio.s }]}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            accessibilityLabel={toast.message}
            testID="toast"
          >
            <Icon icon={toast.tone === "error" ? AlertCircleIcon : CheckmarkCircle02Icon} tint={color.lime} />
            <Text style={[tipo.detalle, styles.text]}>{toast.message}</Text>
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
    left: espacio.l,
    right: espacio.l,
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.m,
    backgroundColor: color.ink,
    borderRadius: radio.insignia,
    paddingVertical: espacio.m,
    paddingHorizontal: espacio.l,
  },
  text: { flex: 1, color: color.paper },
});
