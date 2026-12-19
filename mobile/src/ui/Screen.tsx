import type { ReactElement, ReactNode } from "react";
import {
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type RefreshControlProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, espacio } from "../tema";

type ScreenProps = {
  children: ReactNode;
  background?: ImageSourcePropType;
  footer?: ReactNode;
  gap?: number;
  refreshControl?: ReactElement<RefreshControlProps>;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
};

export function Screen({ children, background, footer, gap = espacio.base, refreshControl, onScroll }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      {background !== undefined ? <Image source={background} style={styles.background} resizeMode="cover" /> : null}
      <View style={[styles.flex, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.content, { gap }]}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
            onScroll={onScroll}
            scrollEventThrottle={200}
          >
            {children}
          </ScrollView>
          {footer !== undefined ? <View style={styles.footer}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

export function Spacer() {
  return <View style={styles.flex} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.paper },
  background: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: espacio.l, paddingVertical: espacio.l },
  footer: { paddingHorizontal: espacio.l, paddingTop: espacio.s, paddingBottom: espacio.base },
});
