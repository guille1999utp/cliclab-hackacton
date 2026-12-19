import {
  ArrowRight01Icon,
  MoneyReceive01Icon,
  Plug01Icon,
  Shield01Icon,
  SmartPhone01Icon,
  Upload04Icon,
  WifiDisconnected01Icon,
} from "@hugeicons/core-free-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { ApiError, getMe } from "../src/api";
import { formatCop } from "../src/format";
import { UNPAIRED_NOTICE_PARAM, clearPairing, ensureNativeConfigured, loadPairing, savePairing } from "../src/pairing";
import { PanelError, getDashboard, type Dashboard } from "../src/panel-api";
import { PERMISSION_POLL_MS, readPermissions, samePermissions, type PermissionState } from "../src/permissions";
import { color, espacio, estado, radio, sombra, tipo } from "../src/tema";
import { texts } from "../src/texts";
import {
  Banner,
  Card,
  Divider,
  EmptyState,
  Icon,
  Logo,
  PaymentRow,
  QuickAction,
  Rise,
  Screen,
  SectionTitle,
  Skeleton,
} from "../src/ui";
import { UploadSheet } from "../src/upload-sheet";

const t = texts.panel;
const REFRESH_MS = 10_000;

type PanelState = "loading" | "ready" | "unavailable" | "error";

export default function HomeScreen() {
  const [businessName, setBusinessName] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<PermissionState>(() => readPermissions());
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [panelState, setPanelState] = useState<PanelState>("loading");
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const leaving = useRef(false);

  const refreshPermissions = useCallback(() => {
    const next = readPermissions();
    setPermissions((current) => (samePermissions(current, next) ? current : next));
  }, []);

  const refresh = useCallback(async () => {
    refreshPermissions();
    const current = await loadPairing();
    if (current === null) {
      if (!leaving.current) {
        leaving.current = true;
        router.replace("/vincular");
      }
      return;
    }
    setBusinessName(current.businessName);
    await ensureNativeConfigured();
    const me = getMe()
      .then(async (status) => {
        setOffline(false);
        if (status.businessName !== null && status.businessName !== current.businessName) {
          const saved = await savePairing({ ...current, businessName: status.businessName });
          setBusinessName(saved.businessName);
        }
      })
      .catch(async (cause: unknown) => {
        if (cause instanceof ApiError && cause.code === "UNAUTHORIZED") {
          await clearPairing();
          if (!leaving.current) {
            leaving.current = true;
            router.replace({ pathname: "/vincular", params: { aviso: UNPAIRED_NOTICE_PARAM } });
          }
          return;
        }
        setOffline(cause instanceof ApiError && cause.code === "NETWORK");
      });
    const panel = getDashboard()
      .then((next) => {
        setDashboard(next);
        setPanelState("ready");
      })
      .catch((cause: unknown) => {
        if (cause instanceof PanelError && cause.code === "UNAVAILABLE") {
          setPanelState("unavailable");
          return;
        }
        setPanelState((state) => (state === "ready" ? state : "error"));
      });
    await Promise.all([me, panel]);
  }, [refreshPermissions]);

  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      void refresh();
      const timer = setInterval(() => void refresh(), REFRESH_MS);
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void refresh();
      });
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, [refresh]),
  );

  const permissionsMissing = !permissions.notifications || !permissions.sms;

  useFocusEffect(
    useCallback(() => {
      if (!permissionsMissing) return;
      const timer = setInterval(refreshPermissions, PERMISSION_POLL_MS);
      return () => clearInterval(timer);
    }, [permissionsMissing, refreshPermissions]),
  );

  const pullToRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const retry = () => {
    setPanelState("loading");
    void refresh();
  };

  const suspicious = dashboard?.suspicious ?? 0;
  const recent = dashboard?.recent ?? [];

  return (
    <>
      <Screen
        gap={espacio.l}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void pullToRefresh()} colors={[color.indigo]} />}
      >
        <Rise index={0} style={styles.header}>
          <View style={styles.headerText}>
            <Text style={tipo.detalle}>{t.hello}</Text>
            {businessName === null ? (
              <Skeleton height={34} width="70%" />
            ) : (
              <Text style={tipo.titulo} maxFontSizeMultiplier={1.3} accessibilityRole="header" testID="home-business" numberOfLines={2}>
                {businessName}
              </Text>
            )}
          </View>
          <Logo size={44} />
        </Rise>

        {offline ? <Banner text={texts.errors.network} tone="gray" icon={WifiDisconnected01Icon} testID="home-offline" /> : null}

        <Rise index={1}>
          <Card style={[styles.today, sombra.flotante]} testID="home-today">
            <Text style={[tipo.insignia, styles.overline]}>{t.todayIn.toUpperCase()}</Text>
            {panelState === "loading" && dashboard === null ? (
              <Skeleton height={48} width="60%" />
            ) : (
              <Text style={tipo.monto} testID="home-today-amount" adjustsFontSizeToFit numberOfLines={1}>
                {dashboard !== null ? formatCop(dashboard.received) : "—"}
              </Text>
            )}
            <Text style={tipo.detalle} testID="home-today-count">
              {dashboard !== null ? t.todayCount(dashboard.count) : panelState === "unavailable" ? t.unavailable : " "}
            </Text>
            {dashboard !== null && dashboard.unconfirmed > 0 ? (
              <Text style={tipo.detalle} testID="home-today-split">
                {t.todaySplit(formatCop(dashboard.verified), formatCop(dashboard.unconfirmed))}
              </Text>
            ) : null}
          </Card>
        </Rise>

        <Rise index={2}>
          {permissionsMissing ? (
            <Pressable
              onPress={() => router.push("/permisos")}
              testID="home-phone-missing"
              accessibilityRole="button"
              accessibilityLabel={`${t.phoneMissingTitle}. ${t.phoneMissingBody}`}
              style={({ pressed }) => [styles.missing, pressed ? styles.pressed : null]}
            >
              <View style={styles.missingIcon}>
                <Icon icon={SmartPhone01Icon} tint={color.ink} />
              </View>
              <View style={styles.missingText}>
                <Text style={[tipo.seccion, styles.onInk]}>{t.phoneMissingTitle}</Text>
                <Text style={[tipo.detalle, styles.onInkSoft]}>{t.phoneMissingBody}</Text>
              </View>
              <Icon icon={ArrowRight01Icon} tint={color.lime} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.push("/este-celular")}
              testID="home-phone-ok"
              accessibilityRole="button"
              style={styles.phoneOk}
            >
              <View style={styles.dot} />
              <Text style={tipo.detalle}>{t.phoneOk}</Text>
            </Pressable>
          )}
        </Rise>

        <Rise index={3} style={styles.section}>
          <SectionTitle>{t.quickTitle}</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow} style={styles.quickScroll}>
            <QuickAction icon={Upload04Icon} label={t.quickUpload} onPress={() => setUploadOpen(true)} testID="quick-upload" />
            <QuickAction icon={MoneyReceive01Icon} label={t.quickPayments} onPress={() => router.push("/ingresos")} testID="quick-payments" />
            <QuickAction
              icon={Shield01Icon}
              label={t.quickSuspicious}
              onPress={() => router.push("/sospechosos")}
              testID="quick-suspicious"
              count={suspicious}
            />
            <QuickAction icon={Plug01Icon} label={t.quickConnections} onPress={() => router.push("/conexiones")} testID="quick-connections" />
          </ScrollView>
        </Rise>

        <Rise index={4} style={styles.section}>
          <SectionTitle
            action={
              <Pressable onPress={() => router.push("/ingresos")} testID="home-see-all" accessibilityRole="button" hitSlop={8} style={styles.seeAll}>
                <Text style={[tipo.boton, styles.link]}>{t.seeAll}</Text>
                <Icon icon={ArrowRight01Icon} tint={color.indigo} small />
              </Pressable>
            }
          >
            {t.recentTitle}
          </SectionTitle>
          <Card style={styles.list} testID="home-recent">
            {panelState === "loading" && dashboard === null ? (
              <View style={styles.skeletons}>
                <Skeleton height={56} />
                <Skeleton height={56} />
                <Skeleton height={56} />
              </View>
            ) : panelState === "unavailable" ? (
              <EmptyState title={t.unavailable} body={t.unavailableBody} onRetry={retry} testID="home-unavailable" />
            ) : panelState === "error" && dashboard === null ? (
              <EmptyState title={t.loadFailed} onRetry={retry} testID="home-error" />
            ) : recent.length === 0 ? (
              <EmptyState title={t.noRecent} icon={MoneyReceive01Icon} testID="home-recent-empty" />
            ) : (
              recent.map((payment, index) => (
                <View key={payment.id}>
                  {index > 0 ? <Divider /> : null}
                  <PaymentRow
                    payment={payment}
                    testID={`home-recent-${index}`}
                    onPress={() => router.push({ pathname: "/pago/[id]", params: { id: payment.id } })}
                  />
                </View>
              ))
            )}
          </Card>
        </Rise>
      </Screen>

      <UploadSheet visible={uploadOpen} onClose={() => setUploadOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: espacio.m },
  headerText: { flex: 1, gap: 2 },
  today: { alignItems: "center", gap: espacio.xs, paddingVertical: espacio.xl },
  overline: { color: color.inkSoft, letterSpacing: 1 },
  missing: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.base,
    backgroundColor: color.ink,
    borderRadius: radio.panel,
    padding: espacio.l,
  },
  missingIcon: {
    width: 44,
    height: 44,
    borderRadius: radio.icono,
    backgroundColor: color.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  missingText: { flex: 1, gap: 2 },
  onInk: { color: color.paper },
  onInkSoft: { color: color.sand },
  pressed: { opacity: 0.85 },
  phoneOk: { flexDirection: "row", alignItems: "center", gap: espacio.s, minHeight: 32, alignSelf: "center" },
  dot: { width: 8, height: 8, borderRadius: radio.insignia, backgroundColor: estado.ok.dot },
  section: { gap: espacio.m },
  quickScroll: { marginHorizontal: -espacio.l },
  quickRow: { gap: espacio.m, paddingHorizontal: espacio.l },
  seeAll: { flexDirection: "row", alignItems: "center", gap: 2, minHeight: 44 },
  link: { color: color.indigo },
  list: { paddingVertical: espacio.xs, gap: 0 },
  skeletons: { gap: espacio.m, paddingVertical: espacio.m },
});
