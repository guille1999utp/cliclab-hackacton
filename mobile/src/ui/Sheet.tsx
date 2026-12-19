import { useEffect, useMemo, type ReactNode } from "react";
import { Modal, PanResponder, Pressable, StyleSheet, View } from "react-native";
import Animated, { SlideInDown, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, espacio, radio, sombra, tiempo } from "../tema";
import { ease } from "./motion";

const BACKDROP = "rgba(30, 30, 30, 0.45)";
const DISMISS_DISTANCE = 80;

type SheetProps = { visible: boolean; onClose: () => void; children: ReactNode; testID?: string };

export function Sheet({ visible, onClose, children, testID }: SheetProps) {
  const insets = useSafeAreaInsets();
  const drag = useSharedValue(0);

  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => {
          drag.set(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > DISMISS_DISTANCE || gesture.vy > 1.2) {
            onClose();
            return;
          }
          drag.set(withTiming(0, { duration: tiempo.estado, easing: ease }));
        },
        onPanResponderTerminate: () => {
          drag.set(withTiming(0, { duration: tiempo.estado, easing: ease }));
        },
      }),
    [drag, onClose],
  );

  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drag.value }] }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="sheet-backdrop" />
        <Animated.View
          entering={SlideInDown.duration(tiempo.entrada).easing(ease)}
          style={[styles.sheet, sombra.hoja, { paddingBottom: insets.bottom + espacio.l }, dragStyle]}
          testID={testID}
          {...pan.panHandlers}
        >
          <View style={styles.handle} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: BACKDROP },
  backdrop: { flex: 1 },
  sheet: {
    backgroundColor: color.card,
    borderTopLeftRadius: radio.panel,
    borderTopRightRadius: radio.panel,
    paddingHorizontal: espacio.l,
    paddingTop: espacio.m,
    gap: espacio.m,
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: radio.insignia,
    backgroundColor: color.line,
    marginBottom: espacio.s,
  },
});
