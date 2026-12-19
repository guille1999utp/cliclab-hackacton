import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { color, espacio, radio, tiempo, tipo } from "../tema";
import { Badge } from "./Badge";
import { softHaptic, ease } from "./motion";
import { Skeleton } from "./Skeleton";
import type { StatusTone } from "./status";

type LastNoticeCardProps = {
  title: string;
  amount: string | null;
  detail: string;
  status: { label: string; tone: StatusTone } | null;
  statusTestID: string;
  emptyText: string;
  loading: boolean;
  arrivalKey: string | null;
  testID: string;
};

const GROW_FROM = 0.96;

export function LastNoticeCard({
  title,
  amount,
  detail,
  status,
  statusTestID,
  emptyText,
  loading,
  arrivalKey,
  testID,
}: LastNoticeCardProps) {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (arrivalKey === null) return;
    softHaptic();
    scale.set(
      withSequence(
        withTiming(GROW_FROM, { duration: 0, reduceMotion: ReduceMotion.System }),
        withTiming(1, { duration: tiempo.entrada, easing: ease, reduceMotion: ReduceMotion.System }),
      ),
    );
  }, [arrivalKey, scale]);

  const growStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  if (loading) {
    return (
      <View style={[styles.card, styles.empty]} testID={testID}>
        <Skeleton height={20} width="60%" />
        <Skeleton height={48} width="70%" />
        <Skeleton height={20} width="45%" />
      </View>
    );
  }

  const hasNotice = detail.length > 0 || amount !== null;

  return (
    <Animated.View style={[styles.card, hasNotice ? styles.accent : styles.empty, growStyle]} testID={testID}>
      <Text style={tipo.cuerpoMedio}>{title}</Text>
      {hasNotice ? (
        <>
          {amount !== null ? (
            <Text style={tipo.monto} maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit>
              {amount}
            </Text>
          ) : null}
          <View style={styles.footer}>
            <Text style={[tipo.cuerpoMedio, styles.detail]}>{detail}</Text>
            {status !== null ? <Badge label={status.label} tone={status.tone} testID={statusTestID} onAccent /> : null}
          </View>
        </>
      ) : (
        <Text style={tipo.detalle}>{emptyText}</Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radio.panel, padding: espacio.l, gap: espacio.s },
  accent: { backgroundColor: color.lime },
  empty: { backgroundColor: color.card },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m, flexWrap: "wrap" },
  detail: { flexShrink: 1, fontVariant: ["tabular-nums"] },
});
