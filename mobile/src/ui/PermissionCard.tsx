import { useEffect, useRef, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { espacio, tipo } from "../tema";
import { Badge } from "./Badge";
import { Card } from "./Card";
import { IconTile, type IconShape } from "./Icon";
import { softHaptic, stateIn, stateOut } from "./motion";

type PermissionCardProps = {
  icon: IconShape;
  title: string;
  body: string;
  testID: string;
  active?: boolean;
  activeLabel?: string;
  activeTestID?: string;
  children?: ReactNode;
};

export function PermissionCard({
  icon,
  title,
  body,
  testID,
  active = false,
  activeLabel,
  activeTestID,
  children,
}: PermissionCardProps) {
  const wasActive = useRef(active);

  useEffect(() => {
    if (active && !wasActive.current) softHaptic();
    wasActive.current = active;
  }, [active]);

  return (
    <Card testID={testID}>
      <View style={styles.header}>
        <IconTile icon={icon} />
        <Text style={[tipo.seccion, styles.title]} maxFontSizeMultiplier={1.3} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <Text style={tipo.detalle}>{body}</Text>
      {active && activeLabel !== undefined ? (
        <Animated.View entering={stateIn} key="active">
          <Badge label={activeLabel} tone="green" testID={activeTestID} />
        </Animated.View>
      ) : (
        <Animated.View exiting={stateOut} style={styles.actions} key="actions">
          {children}
        </Animated.View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: espacio.m },
  title: { flex: 1 },
  actions: { gap: espacio.m },
});
