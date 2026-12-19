import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { ReduceMotion, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { color, espacio, tipo } from "../tema";
import { Icon } from "./Icon";
import { ease } from "./motion";
import { statusLook, type StatusTone } from "./status";

type ActivityRowProps = {
  title: string;
  time: string;
  amount: string | null;
  result: string;
  tone: StatusTone;
  testID: string;
  resultTestID: string;
  fresh?: boolean;
};

const FLASH_MS = 1200;

export function ActivityRow({ title, time, amount, result, tone, testID, resultTestID, fresh = false }: ActivityRowProps) {
  const look = statusLook[tone];
  const flash = useSharedValue(fresh ? 1 : 0);

  useEffect(() => {
    if (!fresh) return;
    flash.set(1);
    flash.set(withTiming(0, { duration: FLASH_MS, easing: ease, reduceMotion: ReduceMotion.System }));
  }, [fresh, flash]);

  const flashStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(flash.value, [0, 1], [color.paper, color.lime]),
  }));

  return (
    <Animated.View style={[styles.row, flashStyle]} testID={testID}>
      <View style={styles.side}>
        <Text style={tipo.cuerpoMedio} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[tipo.detalle, styles.tabular]}>{time}</Text>
      </View>
      <View style={[styles.side, styles.end]}>
        {amount !== null ? <Text style={tipo.cifra}>{amount}</Text> : null}
        <View style={styles.result} testID={resultTestID} accessibilityLabel={resultTestID}>
          <Icon icon={look.icon} tint={look.fg} small />
          <Text style={[tipo.detalle, { color: look.fg }]}>{result}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: espacio.m,
    paddingVertical: espacio.m,
  },
  side: { gap: 2, flexShrink: 1 },
  end: { alignItems: "flex-end", flexShrink: 0 },
  result: { flexDirection: "row", alignItems: "center", gap: espacio.xs },
  tabular: { fontVariant: ["tabular-nums"] },
});
