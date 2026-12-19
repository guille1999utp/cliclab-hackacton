import { StyleSheet, Text, View } from "react-native";

import { color, espacio, radio, tipo } from "../tema";
import { Icon, type IconShape } from "./Icon";
import { statusLook, type StatusTone } from "./status";

type BadgeProps = {
  label: string;
  tone: StatusTone;
  testID?: string;
  icon?: IconShape;
  onAccent?: boolean;
};

export function Badge({ label, tone, testID, icon, onAccent = false }: BadgeProps) {
  const look = statusLook[tone];
  return (
    <View
      style={[styles.badge, { backgroundColor: onAccent ? color.card : look.bg }]}
      testID={testID}
      accessibilityLabel={testID ?? label}
    >
      <Icon icon={icon ?? look.icon} tint={look.fg} small />
      <Text style={[tipo.insignia, { color: look.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.xs + 2,
    minHeight: 28,
    borderRadius: radio.insignia,
    paddingHorizontal: espacio.m,
  },
});
