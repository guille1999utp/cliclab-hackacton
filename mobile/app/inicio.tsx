import Constants from "expo-constants";
import * as Device from "expo-device";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, getMe, unpair, type LastNotice } from "../src/api";
import { BANKS } from "../src/banks";
import { CAPTURE_UNAVAILABLE_MESSAGE, Capture, type Entry, type EntryResult, type TestKind } from "../src/capture";
import { WEB_URL } from "../src/config";
import { extractAmount, formatBogotaDateTime, formatBogotaTime, formatCop, toDate } from "../src/format";
import {
  UNPAIRED_NOTICE_PARAM,
  clearPairing,
  ensureNativeConfigured,
  getServerUrl,
  loadPairing,
  reconfigureNative,
  sameCaptureLists,
  savePairing,
  withDevPackages,
  type Pairing,
} from "../src/pairing";
import { readActivity, readPermissions, type PermissionState } from "../src/permissions";
import { ServerSheet } from "../src/server-sheet";
import { noticeStatusLabel, texts } from "../src/texts";
import { colors, fontSize, spacing, type StatusTone } from "../src/theme";
import { useToast } from "../src/toast";
import { Badge, Banner, Button, Card, Dot, Sheet } from "../src/ui";

const t = texts.home;
const REFRESH_MS = 10_000;
const LONG_PRESS_MS = 2000;
const APP_VERSION = Constants.expoConfig?.version ?? "1.0.0";

const RESULT_VIEW: Record<EntryResult, { label: string; tone: StatusTone }> = {
  SENT: { label: t.resultSent, tone: "green" },
  QUEUED: { label: t.resultQueued, tone: "amber" },
  DROPPED: { label: t.resultDropped, tone: "red" },
};

const normalize = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const senderLabel = (entry: Entry): string => {
  if (entry.channel === "test") return t.testChannel;
  if (entry.channel === "push") return entry.sender;
  const preview = normalize(entry.preview);
  const byKeyword = BANKS.find((bank) => bank.smsKeywords.some((keyword) => preview.includes(normalize(keyword))));
  const bySender = BANKS.find((bank) => bank.smsSenders.includes(entry.sender));
  const bank = byKeyword ?? bySender;
  return bank === undefined ? entry.sender : `${bank.nombre} · ${entry.sender}`;
};

const sortActivity = (entries: Entry[]): Entry[] =>
  [...entries]
    .sort((a, b) => (toDate(b.at)?.getTime() ?? 0) - (toDate(a.at)?.getTime() ?? 0))
    .slice(0, 20);

const lastNoticeLine = (notice: LastNotice): string =>
  [notice.amount !== null ? formatCop(notice.amount) : null, notice.bankName || null, formatBogotaTime(notice.receivedAt) || null]
    .filter((part): part is string => part !== null)
    .join(" · ");

const testResultMessage = (result: EntryResult, kind: TestKind): { message: string; error: boolean } => {
  if (result === "SENT") return { message: kind === "test" ? t.testOk : texts.dev.simulateSent, error: false };
  if (result === "QUEUED") return { message: t.testQueued, error: true };
  return { message: t.testDropped, error: true };
};

export default function HomeScreen() {
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [permissions, setPermissions] = useState<PermissionState>(() => readPermissions());
  const [activity, setActivity] = useState<Entry[]>(() => sortActivity(readActivity()));
  const [lastNotice, setLastNotice] = useState<LastNotice | null>(null);
  const [offline, setOffline] = useState(false);
  const [testing, setTesting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [unpairing, setUnpairing] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const [serverUrl, setServerUrlState] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const leaving = useRef(false);
  const unpairingSelf = useRef(false);
  const toast = useToast();

  const goToPair = useCallback((withNotice: boolean) => {
    if (leaving.current) return;
    leaving.current = true;
    router.replace(withNotice ? { pathname: "/vincular", params: { aviso: UNPAIRED_NOTICE_PARAM } } : "/vincular");
  }, []);

  const handleUnauthorized = useCallback(async () => {
    await clearPairing();
    goToPair(true);
  }, [goToPair]);

  const refreshLocal = useCallback(() => {
    setPermissions(readPermissions());
    setActivity(sortActivity(readActivity()));
  }, []);

  const refresh = useCallback(async () => {
    if (unpairingSelf.current) return;
    refreshLocal();
    const current = await loadPairing();
    if (current === null) {
      goToPair(false);
      return;
    }
    setPairing(current);
    await ensureNativeConfigured();
    try {
      const status = await getMe();
      setOffline(false);
      setLastNotice(status.lastNotice);
      const nextCapture = status.capture !== null ? withDevPackages(status.capture) : current.capture;
      const next: Pairing = {
        ...current,
        businessName: status.businessName ?? current.businessName,
        webUrl: status.webUrl ?? current.webUrl,
        capture: nextCapture,
      };
      const captureChanged = !sameCaptureLists(nextCapture, current.capture);
      if (captureChanged || next.businessName !== current.businessName || next.webUrl !== current.webUrl) {
        setPairing(await savePairing(next));
      }
    } catch (cause) {
      if (unpairingSelf.current) return;
      if (cause instanceof ApiError && cause.code === "UNAUTHORIZED") {
        await handleUnauthorized();
        return;
      }
      setOffline(cause instanceof ApiError && cause.code === "NETWORK");
    }
  }, [goToPair, handleUnauthorized, refreshLocal]);

  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      unpairingSelf.current = false;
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

  const runTest = async (kind: TestKind) => {
    if (Capture === null) {
      toast.show(CAPTURE_UNAVAILABLE_MESSAGE, "error");
      return;
    }
    const setBusy = kind === "test" ? setTesting : setSimulating;
    setBusy(true);
    try {
      await reconfigureNative();
      const result = await Capture.sendTest(kind);
      const view = testResultMessage(result, kind);
      toast.show(view.message, view.error ? "error" : "neutral");
    } catch {
      toast.show(t.testFailed, "error");
    } finally {
      setBusy(false);
      refreshLocal();
    }
  };

  const openPanel = () => {
    const url = pairing?.webUrl || WEB_URL;
    if (url.length === 0) {
      toast.show(t.noPanelUrl, "error");
      return;
    }
    void Linking.openURL(url).catch(() => toast.show(t.noPanelUrl, "error"));
  };

  const confirmUnpair = async () => {
    setUnpairing(true);
    unpairingSelf.current = true;
    try {
      await unpair();
    } catch (cause) {
      if (!(cause instanceof ApiError && cause.code === "UNAUTHORIZED")) {
        unpairingSelf.current = false;
        setUnpairing(false);
        toast.show(cause instanceof ApiError && cause.code === "NETWORK" ? texts.errors.network : texts.errors.server, "error");
        return;
      }
    }
    await clearPairing();
    setConfirmOpen(false);
    setUnpairing(false);
    goToPair(false);
  };

  const openDevMenu = () => {
    setServerUrlState(null);
    setDevOpen(true);
  };

  const model = Device.modelName ?? "Android";
  const businessName = pairing?.businessName ?? "";
  const bothOff = !permissions.notifications && !permissions.sms;
  const noticeStatus = lastNotice !== null ? noticeStatusLabel(lastNotice.paymentStatus, lastNotice.paymentOrigin) : null;

  const statusRow = (label: string, active: boolean, testID: string) => (
    <View style={styles.statusRow} testID={testID} accessibilityLabel={`${testID}-${active ? "on" : "off"}`}>
      <Dot tone={active ? "green" : "gray"} />
      <Text style={styles.statusText}>
        {label} · {active ? t.active : t.off}
      </Text>
      {active ? null : (
        <Pressable
          onPress={() => router.push("/permisos")}
          testID={`${testID}-activate`}
          accessibilityLabel={`${testID}-activate`}
          accessibilityRole="link"
          hitSlop={8}
        >
          <Text style={styles.activate}>{t.activate}</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.business} testID="home-business" accessibilityLabel="home-business">
            {businessName}
          </Text>
          <Text style={styles.device}>{t.device(model)}</Text>
        </View>

        {Capture === null ? <Banner text={CAPTURE_UNAVAILABLE_MESSAGE} tone="red" testID="capture-unavailable" /> : null}
        {offline ? <Banner text={texts.errors.network} tone="gray" testID="home-offline" /> : null}

        <Card>
          <Text style={styles.sectionTitle}>{t.statusTitle}</Text>
          {statusRow(t.notifications, permissions.notifications, "home-status-notifications")}
          {statusRow(t.sms, permissions.sms, "home-status-sms")}
          {bothOff ? <Banner text={t.bothOff} tone="amber" testID="home-both-off" /> : null}
        </Card>

        <Card testID="home-last-notice">
          <Text style={styles.sectionTitle}>{t.lastNoticeTitle}</Text>
          {lastNotice !== null ? (
            <View style={styles.noticeRow}>
              <Text style={styles.noticeText}>{lastNoticeLine(lastNotice)}</Text>
              {noticeStatus !== null ? <Badge label={noticeStatus.label} tone={noticeStatus.tone} testID="home-last-notice-status" /> : null}
            </View>
          ) : (
            <Text style={styles.muted}>{t.noNotice}</Text>
          )}
        </Card>

        <Card testID="home-activity">
          <Text style={styles.sectionTitle}>{t.activityTitle}</Text>
          {activity.length === 0 ? <Text style={styles.muted}>{t.noActivity}</Text> : null}
          {activity.map((entry, index) => {
            const amount = extractAmount(entry.preview);
            const result = RESULT_VIEW[entry.result];
            return (
              <View key={`${entry.at}-${index}`} style={styles.activityRow} testID={`home-activity-${index}`}>
                <View style={styles.activityMain}>
                  <Text style={styles.activitySender} numberOfLines={1}>
                    {senderLabel(entry)}
                    {amount !== null ? ` · ${formatCop(amount)}` : ""}
                  </Text>
                  <Text style={styles.muted}>{formatBogotaDateTime(entry.at)}</Text>
                </View>
                <Badge label={result.label} tone={result.tone} testID={`home-activity-${index}-${entry.result}`} />
              </View>
            );
          })}
        </Card>

        <Button label={t.testConnection} onPress={() => void runTest("test")} testID="home-test-connection" loading={testing} />
        <Button label={t.openPanel} onPress={openPanel} testID="home-open-panel" variant="secondary" />
        <Button label={t.unpair} onPress={() => setConfirmOpen(true)} testID="home-unpair" variant="danger-link" />

        <Pressable
          testID="home-version"
          accessibilityLabel="home-version"
          delayLongPress={LONG_PRESS_MS}
          onLongPress={openDevMenu}
          style={styles.version}
        >
          <Text style={styles.versionText}>{t.version(APP_VERSION)}</Text>
        </Pressable>
      </ScrollView>

      <Sheet visible={confirmOpen} onClose={() => setConfirmOpen(false)} testID="unpair-sheet">
        <Text style={styles.sheetText}>{t.unpairQuestion(businessName)}</Text>
        <Button label={t.unpairConfirm} onPress={() => void confirmUnpair()} testID="unpair-confirm" loading={unpairing} style={styles.danger} />
        <Button label={t.unpairCancel} onPress={() => setConfirmOpen(false)} testID="unpair-cancel" variant="secondary" />
      </Sheet>

      <Sheet visible={devOpen} onClose={() => setDevOpen(false)} testID="dev-menu">
        <Text style={styles.sectionTitle}>{texts.dev.title}</Text>
        <Button
          label={texts.dev.simulateNequi}
          onPress={() => void runTest("push-nequi")}
          testID="dev-simulate-nequi"
          loading={simulating}
        />
        <Button
          label={texts.dev.showServer}
          onPress={() => void getServerUrl().then(setServerUrlState)}
          testID="dev-show-server"
          variant="secondary"
        />
        {serverUrl !== null ? (
          <Text style={styles.serverUrl} selectable testID="dev-server-url" accessibilityLabel="dev-server-url">
            {serverUrl}
          </Text>
        ) : null}
        <Button
          label={texts.dev.changeServer}
          onPress={() => {
            setDevOpen(false);
            setServerOpen(true);
          }}
          testID="dev-change-server"
          variant="secondary"
        />
        <Button label={texts.dev.close} onPress={() => setDevOpen(false)} testID="dev-close" variant="link" />
      </Sheet>

      <ServerSheet visible={serverOpen} onClose={() => setServerOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg },
  header: { gap: spacing.xs },
  business: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.text },
  device: { fontSize: fontSize.sm, color: colors.textMuted },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text },
  statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statusText: { fontSize: fontSize.sm, color: colors.text, flexShrink: 1 },
  activate: { fontSize: fontSize.sm, color: colors.brand, fontWeight: "700", textDecorationLine: "underline" },
  noticeRow: { gap: spacing.sm },
  noticeText: { fontSize: fontSize.md, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  muted: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  activityMain: { flex: 1, gap: 2 },
  activitySender: { fontSize: fontSize.sm, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] },
  version: { alignSelf: "center", padding: spacing.md },
  versionText: { fontSize: fontSize.xs, color: colors.textMuted },
  sheetText: { fontSize: fontSize.md, color: colors.text, lineHeight: 22 },
  danger: { backgroundColor: colors.red },
  serverUrl: { fontSize: fontSize.sm, color: colors.text, fontFamily: "monospace" },
});
