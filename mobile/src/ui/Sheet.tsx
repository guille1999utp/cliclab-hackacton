import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Dimensions, Keyboard, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, espacio, radio, sombra, tiempo } from "../tema";
import { texts } from "../texts";
import { ease } from "./motion";

const BACKDROP = "rgba(30, 30, 30, 0.45)";
const DISMISS_DISTANCE = 80;

type SheetProps = { visible: boolean; onClose: () => void; children: ReactNode; testID?: string };

export function Sheet({ visible, onClose, children, testID }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const drag = useSharedValue(0);
  const hidden = useSharedValue(1);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible) return;
    drag.set(0);
    hidden.set(1);
    hidden.set(withTiming(0, { duration: tiempo.entrada, easing: ease, reduceMotion: ReduceMotion.System }));
  }, [visible, drag, hidden]);

  useEffect(() => {
    if (!visible) return;
    const shown = Keyboard.addListener("keyboardDidShow", (event) =>
      setKeyboardHeight(Math.max(event.endCoordinates.height, Dimensions.get("screen").height - event.endCoordinates.screenY)),
    );
    const gone = Keyboard.addListener("keyboardDidHide", () => setKeyboardHeight(0));
    return () => {
      shown.remove();
      gone.remove();
      setKeyboardHeight(0);
    };
  }, [visible]);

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

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drag.value + hidden.value * screenHeight }],
  }));
  const bottomSpace = (keyboardHeight > 0 ? keyboardHeight : insets.bottom) + espacio.l;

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
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          testID="sheet-backdrop"
          accessibilityLabel={texts.dev.close}
          accessibilityRole="button"
        />
        <Animated.View
          style={[styles.sheet, sombra.hoja, { paddingBottom: bottomSpace }, slideStyle]}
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
