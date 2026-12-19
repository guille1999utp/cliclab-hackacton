import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { color, espacio, tipo } from "../tema";
import { Badge } from "./Badge";
import { Icon, type IconShape } from "./Icon";

type StatusRowProps = {
  icon: IconShape;
  label: string;
  active: boolean;
  activeLabel: string;
  offLabel: string;
  activateLabel: string;
  onActivate: () => void;
  testID: string;
};

const STACK_BELOW_DP = 330;

export function StatusRow({ icon, label, active, activeLabel, offLabel, activateLabel, onActivate, testID }: StatusRowProps) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < STACK_BELOW_DP;
  const stateLabel = active ? activeLabel : offLabel;
  const badge = (
    <View style={styles.badge} importantForAccessibility="no-hide-descendants">
      <Badge label={stateLabel} tone={active ? "green" : "gray"} testID={`${testID}-${active ? "on" : "off"}`} />
    </View>
  );
  return (
    <View style={styles.row} testID={testID}>
      <Icon icon={icon} />
      <View style={styles.main}>
        <Text style={tipo.cuerpoMedio} accessibilityLabel={`${label}, ${stateLabel.toLocaleLowerCase("es-CO")}`}>
          {label}
        </Text>
        {stacked ? <View style={styles.stackedBadge}>{badge}</View> : null}
        {active ? null : (
          <Pressable
            onPress={onActivate}
            testID={`${testID}-activate`}
            accessibilityLabel={`${activateLabel} ${label.toLocaleLowerCase("es-CO")}`}
            accessibilityRole="link"
            style={styles.activate}
          >
            <Text style={[tipo.cuerpoMedio, styles.activateText]}>{activateLabel}</Text>
          </Pressable>
        )}
      </View>
      {stacked ? null : badge}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 48 },
  main: { flex: 1 },
  badge: { alignSelf: "flex-start" },
  stackedBadge: { marginTop: espacio.xs },
  activate: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  activateText: { color: color.indigo, textDecorationLine: "underline" },
});
