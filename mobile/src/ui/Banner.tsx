import { AlertCircleIcon } from "@hugeicons/core-free-icons";
import { StyleSheet, Text, View } from "react-native";

import { espacio, radio, tipo } from "../tema";
import { Icon, type IconShape } from "./Icon";
import { statusLook, type StatusTone } from "./status";

type BannerProps = { text: string; tone?: StatusTone; icon?: IconShape; testID?: string };

export function Banner({ text, tone = "amber", icon = AlertCircleIcon, testID }: BannerProps) {
  const look = statusLook[tone];
  return (
    <View
      style={[styles.banner, { backgroundColor: look.bg }]}
      testID={testID}
      accessibilityLabel={testID ?? text}
      accessibilityRole="alert"
    >
      <Icon icon={icon} tint={look.fg} />
      <Text style={[tipo.detalle, styles.text, { color: look.fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: espacio.m,
    borderRadius: radio.campo,
    padding: espacio.base,
  },
  text: { flex: 1 },
});
