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
  const badge = <Badge label={active ? activeLabel : offLabel} tone={active ? "green" : "gray"} />;
  return (
    <View style={styles.row} testID={testID} accessibilityLabel={`${testID}-${active ? "on" : "off"}`}>
      <Icon icon={icon} />
      <View style={styles.main}>
        <Text style={tipo.cuerpoMedio}>{label}</Text>
        {stacked ? <View style={styles.stackedBadge}>{badge}</View> : null}
        {active ? null : (
          <Pressable
            onPress={onActivate}
            testID={`${testID}-activate`}
            accessibilityLabel={`${testID}-activate`}
            accessibilityHint={activateLabel}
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
  stackedBadge: { marginTop: espacio.xs },
  activate: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  activateText: { color: color.indigo, textDecorationLine: "underline" },
});
