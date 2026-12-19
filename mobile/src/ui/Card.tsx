import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { color, espacio, radio } from "../tema";

type CardProps = { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string };

export function Card({ children, style, testID }: CardProps) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.card,
    borderRadius: radio.panel,
    padding: espacio.l,
    gap: espacio.m,
  },
  divider: { height: 1, backgroundColor: color.line },
});
