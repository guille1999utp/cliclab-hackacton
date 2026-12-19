import { Shield01Icon } from "@hugeicons/core-free-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatBogotaDateTime, formatCop } from "../src/format";
import { PanelError, getSuspicious, type Suspicious } from "../src/panel-api";
import { color, espacio, tipo } from "../src/tema";
import { texts } from "../src/texts";
import { Badge, Card, Divider, EmptyState, Rise, Screen, Skeleton, TopBar } from "../src/ui";

const t = texts.suspicious;

type LoadState = "loading" | "ready" | "unavailable" | "error";

export default function SuspiciousScreen() {
  const [items, setItems] = useState<Suspicious[]>([]);
  const [state, setState] = useState<LoadState>("loading");

  const load = useCallback(async () => {
    try {
      setItems(await getSuspicious());
      setState("ready");
    } catch (cause) {
      setState(cause instanceof PanelError && cause.code === "UNAVAILABLE" ? "unavailable" : "error");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen gap={espacio.base}>
      <Rise index={0}>
        <TopBar title={t.title} onBack={() => router.back()} />
      </Rise>
      <Rise index={1}>
        <Text style={tipo.detalle}>{t.intro}</Text>
      </Rise>
      <Rise index={2}>
        <Card style={styles.list} testID="suspicious-list">
          {state === "loading" ? (
            <View style={styles.skeletons}>
              <Skeleton height={56} />
              <Skeleton height={56} />
            </View>
          ) : state === "unavailable" ? (
            <EmptyState title={texts.panel.unavailable} body={texts.panel.unavailableBody} onRetry={() => void load()} testID="suspicious-unavailable" />
          ) : state === "error" ? (
            <EmptyState title={texts.panel.loadFailed} onRetry={() => void load()} testID="suspicious-error" />
          ) : items.length === 0 ? (
            <EmptyState title={t.empty} icon={Shield01Icon} testID="suspicious-empty" />
          ) : (
            items.map((item, index) => {
              const paymentId = item.paymentId;
              return (
                <View key={item.id}>
                  {index > 0 ? <Divider /> : null}
                  <Pressable
                    testID={`suspicious-row-${index}`}
                    disabled={paymentId === null}
                    onPress={() => {
                      if (paymentId !== null) router.push({ pathname: "/pago/[id]", params: { id: paymentId } });
                    }}
                    style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
                  >
                    <View style={styles.side}>
                      <Text style={tipo.cuerpoMedio} numberOfLines={1}>
                        {item.payerName ?? texts.panel.noName}
                      </Text>
                      <Text style={tipo.detalle} numberOfLines={1}>
                        {[item.bankLabel, formatBogotaDateTime(item.attemptedAt)].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <View style={[styles.side, styles.end]}>
                      <Text style={tipo.cifra}>{item.amount !== null ? formatCop(item.amount) : "–"}</Text>
                      <Badge label={t.kinds[item.kind] ?? item.kind} tone="red" />
                    </View>
                  </Pressable>
                </View>
              );
            })
          )}
        </Card>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: espacio.xs, gap: 0 },
  skeletons: { gap: espacio.m, paddingVertical: espacio.m },
  row: { minHeight: 72, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m, paddingVertical: espacio.m },
  pressed: { backgroundColor: color.sand },
  side: { gap: espacio.xs, flexShrink: 1 },
  end: { alignItems: "flex-end", flexShrink: 0 },
});
