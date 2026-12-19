import { Message01Icon, Notification03Icon, Unlink01Icon, WifiDisconnected01Icon } from "@hugeicons/core-free-icons";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Pressable, StyleSheet, Text, View } from "react-native";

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
import { PERMISSION_POLL_MS, readActivity, readPermissions, samePermissions, type PermissionState } from "../src/permissions";
import { ServerSheet } from "../src/server-sheet";
import { color, espacio, tipo } from "../src/tema";
import { noticeStatusLabel, texts } from "../src/texts";
import {
  ActivityRow,
  Banner,
  Button,
  Card,
  Divider,
  LastNoticeCard,
  Logo,
  Rise,
  Screen,
  Sheet,
  Skeleton,
  StatusRow,
  useToast,
  type StatusTone,
} from "../src/ui";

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
  [...entries].sort((a, b) => (toDate(b.at)?.getTime() ?? 0) - (toDate(a.at)?.getTime() ?? 0)).slice(0, 20);

const lastNoticeDetail = (notice: LastNotice): string =>
  [notice.bankName || null, formatBogotaTime(notice.receivedAt) || null]
    .filter((part): part is string => part !== null)
    .join(" · ");

const noticeKey = (notice: LastNotice | null): string | null =>
  notice === null ? null : `${notice.receivedAt ?? ""}|${notice.amount ?? ""}|${notice.bankName}`;

const entryKey = (entry: Entry): string => `${entry.at}|${entry.channel}|${entry.sender}|${entry.preview}`;

const OFF_LABEL = texts.home.off.replace(/\s*—\s*$/, "");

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
  const [loaded, setLoaded] = useState(false);
  const [arrivalKey, setArrivalKey] = useState<string | null>(null);
  const [freshEntry, setFreshEntry] = useState<string | null>(null);
  const seenNotice = useRef<string | null | undefined>(undefined);
  const seenTopEntry = useRef<string | null | undefined>(undefined);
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

  const refreshPermissions = useCallback(() => {
    const next = readPermissions();
    setPermissions((current) => (samePermissions(current, next) ? current : next));
  }, []);

  const refreshLocal = useCallback(() => {
    refreshPermissions();
    setActivity(sortActivity(readActivity()));
  }, [refreshPermissions]);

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
    } finally {
      setLoaded(true);
    }
  }, [goToPair, handleUnauthorized, refreshLocal]);

  useEffect(() => {
    if (!loaded) return;
    const key = noticeKey(lastNotice);
    if (seenNotice.current !== undefined && key !== null && key !== seenNotice.current) setArrivalKey(key);
    seenNotice.current = key;
  }, [lastNotice, loaded]);

  useEffect(() => {
    const top = activity.length > 0 ? entryKey(activity[0]) : null;
    if (seenTopEntry.current !== undefined && top !== null && top !== seenTopEntry.current) setFreshEntry(top);
    seenTopEntry.current = top;
  }, [activity]);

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

  const permissionsMissing = !permissions.notifications || !permissions.sms;

  useFocusEffect(
    useCallback(() => {
      if (!permissionsMissing) return;
      const timer = setInterval(refreshPermissions, PERMISSION_POLL_MS);
      return () => clearInterval(timer);
    }, [permissionsMissing, refreshPermissions]),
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
  const goToPermissions = () => router.push("/permisos");

  return (
    <>
      <Screen gap={espacio.m}>
        <Rise index={0} style={styles.header}>
          <View style={styles.headerText}>
            {pairing === null ? (
              <Skeleton height={34} width="70%" />
            ) : (
              <Text
                style={tipo.titulo}
                maxFontSizeMultiplier={1.3}
                accessibilityRole="header"
                testID="home-business"
              >
                {businessName}
              </Text>
            )}
            <Text style={tipo.detalle}>{t.device(model)}</Text>
          </View>
          <Logo size={44} />
        </Rise>

        {Capture === null ? <Banner text={CAPTURE_UNAVAILABLE_MESSAGE} tone="red" testID="capture-unavailable" /> : null}
        {offline ? <Banner text={texts.errors.network} tone="gray" icon={WifiDisconnected01Icon} testID="home-offline" /> : null}

        <Rise index={1}>
          <LastNoticeCard
            testID="home-last-notice"
            title={t.lastNoticeTitle}
            amount={lastNotice !== null && lastNotice.amount !== null ? formatCop(lastNotice.amount) : null}
            detail={lastNotice !== null ? lastNoticeDetail(lastNotice) : ""}
            status={noticeStatus}
            statusTestID="home-last-notice-status"
            emptyText={t.noNotice}
            loading={!loaded}
            arrivalKey={arrivalKey}
          />
        </Rise>

        {bothOff ? <Banner text={t.bothOff} testID="home-both-off" /> : null}

        <Rise index={2}>
          <Card style={styles.statusCard}>
            <StatusRow
              icon={Notification03Icon}
              label={t.notifications}
              active={permissions.notifications}
              activeLabel={t.active}
              offLabel={OFF_LABEL}
              activateLabel={t.activate}
              onActivate={goToPermissions}
              testID="home-status-notifications"
            />
            <Divider />
            <StatusRow
              icon={Message01Icon}
              label={t.sms}
              active={permissions.sms}
              activeLabel={t.active}
              offLabel={OFF_LABEL}
              activateLabel={t.activate}
              onActivate={goToPermissions}
              testID="home-status-sms"
            />
          </Card>
        </Rise>

        <Rise index={3} style={styles.actions}>
          <Button label={t.openPanel} onPress={openPanel} testID="home-open-panel" style={styles.action} />
          <Button
            label={t.testConnection}
            onPress={() => void runTest("test")}
            testID="home-test-connection"
            variant="secondary"
            loading={testing}
            style={styles.action}
          />
        </Rise>

        <Rise index={4} style={styles.activity} testID="home-activity">
          <Text style={tipo.seccion} maxFontSizeMultiplier={1.3} accessibilityRole="header">
            {t.activityTitle}
          </Text>
          {activity.length === 0 ? <Text style={tipo.detalle}>{t.noActivity}</Text> : null}
          {activity.map((entry, index) => {
            const amount = extractAmount(entry.preview);
            const result = RESULT_VIEW[entry.result];
            const key = entryKey(entry);
            const repeats = activity.slice(0, index).filter((previous) => entryKey(previous) === key).length;
            return (
              <View key={`${key}#${repeats}`}>
                {index > 0 ? <Divider /> : null}
                <ActivityRow
                  title={senderLabel(entry)}
                  time={formatBogotaDateTime(entry.at)}
                  amount={amount !== null ? formatCop(amount) : null}
                  result={result.label}
                  tone={result.tone}
                  testID={`home-activity-${index}`}
                  resultTestID={`home-activity-${index}-${entry.result}`}
                  fresh={repeats === 0 && key === freshEntry}
                />
              </View>
            );
          })}
        </Rise>

        <Button
          label={t.unpair}
          onPress={() => setConfirmOpen(true)}
          testID="home-unpair"
          variant="danger"
          icon={Unlink01Icon}
          compact
          style={styles.unpair}
        />

        <Pressable
          testID="home-version"
          accessibilityLabel={t.version(APP_VERSION)}
          delayLongPress={LONG_PRESS_MS}
          onLongPress={openDevMenu}
          style={styles.version}
        >
          <Text style={tipo.detalle}>{t.version(APP_VERSION)}</Text>
        </Pressable>
      </Screen>

      <Sheet visible={confirmOpen} onClose={() => setConfirmOpen(false)} testID="unpair-sheet">
        <Text style={[tipo.cuerpo, styles.sheetText]}>{t.unpairQuestion(businessName)}</Text>
        <Button
          label={t.unpairConfirm}
          onPress={() => void confirmUnpair()}
          testID="unpair-confirm"
          variant="danger"
          icon={Unlink01Icon}
          loading={unpairing}
        />
        <Button label={t.unpairCancel} onPress={() => setConfirmOpen(false)} testID="unpair-cancel" variant="secondary" />
      </Sheet>

      <Sheet visible={devOpen} onClose={() => setDevOpen(false)} testID="dev-menu">
        <Text style={tipo.seccion} maxFontSizeMultiplier={1.3}>
          {texts.dev.title}
        </Text>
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
          <Text style={tipo.cifra} selectable testID="dev-server-url">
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
        <Button label={texts.dev.close} onPress={() => setDevOpen(false)} testID="dev-close" variant="quiet" compact />
      </Sheet>

      <ServerSheet visible={serverOpen} onClose={() => setServerOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: espacio.m, marginBottom: espacio.s },
  headerText: { flex: 1, gap: espacio.xs },
  statusCard: { gap: espacio.xs, paddingVertical: espacio.base },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: espacio.m },
  action: { flexGrow: 1, minWidth: "40%", paddingHorizontal: espacio.m },
  activity: { marginTop: espacio.base },
  unpair: { alignSelf: "center", marginTop: espacio.base },
  version: { alignSelf: "center", minHeight: 48, justifyContent: "center", paddingHorizontal: espacio.base },
  sheetText: { marginBottom: espacio.s, color: color.ink },
});
