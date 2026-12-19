import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import { StyleSheet, View } from "react-native";

import { color, radio } from "../tema";

export type IconShape = IconSvgElement;

export function Icon({ icon, tint = color.ink, small = false }: { icon: IconShape; tint?: string; small?: boolean }) {
  return <HugeiconsIcon icon={icon} size={small ? 16 : 24} strokeWidth={small ? 2 : 1.5} color={tint} />;
}

export function IconTile({ icon }: { icon: IconShape }) {
  return (
    <View style={styles.tile} importantForAccessibility="no-hide-descendants">
      <Icon icon={icon} tint={color.lime} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 44,
    height: 44,
    borderRadius: radio.icono,
    backgroundColor: color.ink,
    alignItems: "center",
    justifyContent: "center",
  },
});
