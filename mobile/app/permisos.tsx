import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CAPTURE_UNAVAILABLE_MESSAGE, Capture, type CaptureModule, type KeepAliveStatus } from "../src/capture";
import { getSmsDenials, setSmsDenials } from "../src/pairing";
import { readPermissions } from "../src/permissions";
import { texts } from "../src/texts";
import { colors, fontSize, spacing } from "../src/theme";
import { Badge, Banner, Button, Card, Sheet } from "../src/ui";

const t = texts.permissions;

const readKeepAlive = (): KeepAliveStatus | null => {
  if (Capture === null) return null;
  try {
    return Capture.getKeepAliveStatus();
  } catch {
    return null;
  }
};

const safeOpen = (open: (capture: CaptureModule) => boolean): boolean => {
  if (Capture === null) return false;
  try {
    return open(Capture);
  } catch {
    return false;
  }
};

export default function PermissionsScreen() {
  const [notifications, setNotifications] = useState(false);
  const [sms, setSms] = useState(false);
  const [keepAlive, setKeepAlive] = useState<KeepAliveStatus | null>(null);
  const [openedNotificationSettings, setOpenedNotificationSettings] = useState(false);
  const [smsDenials, setSmsDenialsState] = useState(0);
  const [disclosureOpen, setDisclosureOpen] = useState(false);
  const [keepAliveDone, setKeepAliveDone] = useState(false);
  const [batteryOpened, setBatteryOpened] = useState(false);
  const [autostartOpened, setAutostartOpened] = useState(false);
  const [requestingSms, setRequestingSms] = useState(false);

  const refresh = useCallback(() => {
    const permissions = readPermissions();
    setNotifications(permissions.notifications);
    setSms(permissions.sms);
    setKeepAlive(readKeepAlive());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      void getSmsDenials().then(setSmsDenialsState);
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => subscription.remove();
    }, [refresh]),
  );

  useEffect(() => {
    if (sms && smsDenials > 0) {
      setSmsDenialsState(0);
      void setSmsDenials(0);
    }
  }, [sms, smsDenials]);

  const openNotificationSettings = () => {
    setOpenedNotificationSettings(true);
    safeOpen((capture) => capture.openNotificationAccessSettings());
  };

  const requestSms = async () => {
    setDisclosureOpen(false);
    if (Capture === null) return;
    setRequestingSms(true);
    try {
      const granted = await Capture.requestSmsPermission();
      if (!granted) {
        const next = smsDenials + 1;
        setSmsDenialsState(next);
        await setSmsDenials(next);
      }
    } catch {
      setSms(false);
    } finally {
      setRequestingSms(false);
      refresh();
    }
  };

  const showKeepAlive =
    keepAlive !== null && !keepAliveDone && (keepAlive.needsAutostart || !keepAlive.ignoringBatteryOptimizations);
  const smsBlocked = !sms && smsDenials >= 2;
  const captureMissing = Capture === null;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t.title}</Text>
        <Text style={styles.body}>{t.body}</Text>

        {captureMissing ? <Banner text={CAPTURE_UNAVAILABLE_MESSAGE} tone="red" testID="capture-unavailable" /> : null}

        <Card testID="perm-notifications-card">
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{t.notificationsTitle}</Text>
            {notifications ? <Badge label={t.active} tone="green" testID="perm-notifications-active" /> : null}
          </View>
          <Text style={styles.cardBody}>{t.notificationsBody}</Text>
          {!notifications ? (
            <Button
              label={t.notificationsOpen}
              onPress={openNotificationSettings}
              testID="perm-notifications-open"
              variant="secondary"
              disabled={captureMissing}
            />
          ) : null}
          {!notifications && openedNotificationSettings ? (
            <Text style={styles.hint} testID="perm-notifications-restricted" accessibilityLabel="perm-notifications-restricted">
              {t.notificationsRestricted}
            </Text>
          ) : null}
        </Card>

        <Card testID="perm-sms-card">
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{t.smsTitle}</Text>
            {sms ? <Badge label={t.active} tone="green" testID="perm-sms-active" /> : null}
          </View>
          <Text style={styles.cardBody}>{t.smsBody}</Text>
          {!sms && !smsBlocked ? (
            <Button
              label={t.smsOpen}
              onPress={() => setDisclosureOpen(true)}
              testID="perm-sms-open"
              variant="secondary"
              loading={requestingSms}
              disabled={captureMissing}
            />
          ) : null}
          {smsBlocked ? (
            <>
              <Text style={styles.hint} testID="perm-sms-blocked" accessibilityLabel="perm-sms-blocked">
                {t.smsDeniedTwice}
              </Text>
              <Button
                label={t.smsOpenAppSettings}
                onPress={() => safeOpen((capture) => capture.openAppSettings())}
                testID="perm-sms-app-settings"
                variant="secondary"
              />
            </>
          ) : null}
        </Card>

        {showKeepAlive && keepAlive !== null ? (
          <Card testID="perm-keepalive-card">
            <Text style={styles.cardTitle}>{t.keepAliveTitle}</Text>
            <Text style={styles.cardBody}>{t.keepAliveBody}</Text>
            <Button
              label={t.batteryOpen}
              onPress={() => {
                setBatteryOpened(true);
                safeOpen((capture) => capture.openBatterySettings());
              }}
              testID="perm-battery-open"
              variant="secondary"
            />
            {batteryOpened ? <Text style={styles.hint}>{t.batteryHelp}</Text> : null}
            {keepAlive.hasAutostartScreen ? (
              <>
                <Button
                  label={t.autostartOpen}
                  onPress={() => {
                    setAutostartOpened(true);
                    safeOpen((capture) => capture.openAutostartSettings());
                  }}
                  testID="perm-autostart-open"
                  variant="secondary"
                />
                {autostartOpened ? <Text style={styles.hint}>{t.autostartHelp}</Text> : null}
              </>
            ) : null}
            <Button label={t.keepAliveDone} onPress={() => setKeepAliveDone(true)} testID="perm-keepalive-done" variant="link" />
          </Card>
        ) : null}

        <Button label={t.continue} onPress={() => router.replace("/inicio")} testID="perm-continue" />
      </ScrollView>

      <Sheet visible={disclosureOpen} onClose={() => setDisclosureOpen(false)} testID="sms-disclosure">
        <Text style={styles.cardTitle}>{t.smsTitle}</Text>
        <Text style={styles.sectionTitle}>{t.disclosureDoTitle}</Text>
        <Text style={styles.cardBody}>{t.disclosureDo}</Text>
        <Text style={styles.sectionTitle}>{t.disclosureDontTitle}</Text>
        <Text style={styles.cardBody}>{t.disclosureDont}</Text>
        <Button label={t.disclosureContinue} onPress={() => void requestSms()} testID="sms-disclosure-continue" />
        <Button
          label={t.disclosureLater}
          onPress={() => setDisclosureOpen(false)}
          testID="sms-disclosure-later"
          variant="link"
        />
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg },
  title: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.text },
  body: { fontSize: fontSize.md, color: colors.textMuted, lineHeight: 22 },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  cardTitle: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text, flexShrink: 1 },
  cardBody: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "700", color: colors.text },
  hint: { fontSize: fontSize.sm, color: colors.amber, lineHeight: 20 },
});
