import { ArrowDown01Icon, Calendar03Icon, MoneyReceive01Icon } from "@hugeicons/core-free-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { bogotaDaysAgo } from "../src/format";
import { PanelError, getPayments, type Payment, type PaymentFilter } from "../src/panel-api";
import { color, espacio, radio, tipo } from "../src/tema";
import { texts } from "../src/texts";
import { Button, Card, Chip, Divider, EmptyState, Icon, PaymentRow, Rise, Screen, Sheet, Skeleton, TopBar } from "../src/ui";

const t = texts.payments;
const PAGE_SIZE = 15;

type Period = "today" | "week" | "month" | "all";
const PERIODS: Period[] = ["today", "week", "month", "all"];
const PERIOD_DAYS: Record<Period, number | null> = { today: 0, week: 6, month: 29, all: null };

const FILTERS: (PaymentFilter | null)[] = [null, "VERIFIED", "PENDING", "UNCONFIRMED", "NOT_FOUND"];

type LoadState = "loading" | "ready" | "unavailable" | "error";

export default function PaymentsScreen() {
  const [period, setPeriod] = useState<Period>("month");
  const [filter, setFilter] = useState<PaymentFilter | null>(null);
  const [items, setItems] = useState<Payment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [state, setState] = useState<LoadState>("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [periodOpen, setPeriodOpen] = useState(false);
  const request = useRef(0);

  const load = useCallback(
    async (nextPage: number) => {
      const id = ++request.current;
      const days = PERIOD_DAYS[period];
      try {
        const result = await getPayments({
          status: filter,
          from: days === null ? null : bogotaDaysAgo(days),
          page: nextPage,
          pageSize: PAGE_SIZE,
        });
        if (id !== request.current) return;
        setItems((current) => (nextPage === 1 ? result.data : [...current, ...result.data.filter((p) => !current.some((c) => c.id === p.id))]));
        setTotal(result.total);
        setPage(nextPage);
        setState("ready");
      } catch (cause) {
        if (id !== request.current) return;
        if (nextPage === 1) setState(cause instanceof PanelError && cause.code === "UNAVAILABLE" ? "unavailable" : "error");
      }
    },
    [filter, period],
  );

  useEffect(() => {
    setState("loading");
    setItems([]);
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load(1);
    }, [load]),
  );

  const loadMore = async () => {
    if (loadingMore || state !== "ready" || items.length >= total) return;
    setLoadingMore(true);
    await load(page + 1);
    setLoadingMore(false);
  };

  const pullToRefresh = async () => {
    setRefreshing(true);
    await load(1);
    setRefreshing(false);
  };

  return (
    <>
      <Screen
        gap={espacio.base}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void pullToRefresh()} colors={[color.indigo]} />}
        onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
          if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 240) void loadMore();
        }}
      >
        <Rise index={0}>
          <TopBar
            title={t.title}
            onBack={() => router.back()}
            right={
              <Pressable onPress={() => setPeriodOpen(true)} testID="payments-period" accessibilityRole="button" style={styles.period}>
                <Icon icon={Calendar03Icon} small />
                <Text style={tipo.insignia}>{t.periods[period]}</Text>
                <Icon icon={ArrowDown01Icon} small />
              </Pressable>
            }
          />
        </Rise>

        <Rise index={1}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
            {FILTERS.map((value) => (
              <Chip
                key={value ?? "all"}
                label={value === null ? t.filters.all : t.filters[value]}
                selected={filter === value}
                onPress={() => setFilter(value)}
                testID={`payments-filter-${value ?? "ALL"}`}
              />
            ))}
          </ScrollView>
        </Rise>

        <Rise index={2}>
          <Text style={tipo.detalle}>{t.intro}</Text>
        </Rise>

        <Rise index={3}>
          <Card style={styles.list} testID="payments-list">
            {state === "loading" ? (
              <View style={styles.skeletons}>
                <Skeleton height={56} />
                <Skeleton height={56} />
                <Skeleton height={56} />
                <Skeleton height={56} />
              </View>
            ) : state === "unavailable" ? (
              <EmptyState title={texts.panel.unavailable} body={texts.panel.unavailableBody} onRetry={() => void load(1)} testID="payments-unavailable" />
            ) : state === "error" ? (
              <EmptyState title={texts.panel.loadFailed} onRetry={() => void load(1)} testID="payments-error" />
            ) : items.length === 0 ? (
              <EmptyState title={t.empty} icon={MoneyReceive01Icon} testID="payments-empty" />
            ) : (
              items.map((payment, index) => (
                <View key={payment.id}>
                  {index > 0 ? <Divider /> : null}
                  <PaymentRow
                    payment={payment}
                    testID={`payments-row-${index}`}
                    onPress={() => router.push({ pathname: "/pago/[id]", params: { id: payment.id } })}
                  />
                </View>
              ))
            )}
          </Card>
        </Rise>

        {loadingMore ? (
          <View style={styles.more} testID="payments-loading-more">
            <ActivityIndicator color={color.indigo} />
            <Text style={tipo.detalle}>{t.loadingMore}</Text>
          </View>
        ) : null}
      </Screen>

      <Sheet visible={periodOpen} onClose={() => setPeriodOpen(false)} testID="period-sheet">
        <Text style={tipo.seccion} accessibilityRole="header">
          {t.periodTitle}
        </Text>
        {PERIODS.map((value) => (
          <Button
            key={value}
            label={t.periods[value]}
            onPress={() => {
              setPeriod(value);
              setPeriodOpen(false);
            }}
            testID={`period-${value}`}
            variant={period === value ? "primary" : "secondary"}
          />
        ))}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  period: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.xs,
    minHeight: 44,
    paddingHorizontal: espacio.m,
    borderRadius: radio.insignia,
    backgroundColor: color.card,
  },
  chipsScroll: { marginHorizontal: -espacio.l },
  chips: { gap: espacio.s, paddingHorizontal: espacio.l },
  list: { paddingVertical: espacio.xs, gap: 0 },
  skeletons: { gap: espacio.m, paddingVertical: espacio.m },
  more: { flexDirection: "row", gap: espacio.s, alignItems: "center", justifyContent: "center", paddingVertical: espacio.m },
});
