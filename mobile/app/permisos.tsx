import { BatteryCharging01Icon, Message01Icon, Notification03Icon } from "@hugeicons/core-free-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, StyleSheet, Text } from "react-native";

import { CAPTURE_UNAVAILABLE_MESSAGE, Capture, type CaptureModule, type KeepAliveStatus } from "../src/capture";
import { getSmsDenials, setSmsDenials } from "../src/pairing";
import { PERMISSION_POLL_MS, readPermissions } from "../src/permissions";
import { espacio, tipo } from "../src/tema";
import { texts } from "../src/texts";
import { Banner, Button, PermissionCard, Rise, Screen, Sheet } from "../src/ui";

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

  const missing = !notifications || !sms;

  useFocusEffect(
    useCallback(() => {
      if (!missing) return;
      const timer = setInterval(refresh, PERMISSION_POLL_MS);
      return () => clearInterval(timer);
    }, [missing, refresh]),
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
    <>
      <Screen
        background={require("../assets/fondo-suave.jpg")}
        gap={espacio.m}
        footer={<Button label={t.continue} onPress={() => router.replace("/inicio")} testID="perm-continue" />}
      >
        <Rise index={0} style={styles.intro}>
          <Text style={tipo.titulo} maxFontSizeMultiplier={1.3} accessibilityRole="header">
            {t.title}
          </Text>
          <Text style={tipo.cuerpo}>{t.body}</Text>
        </Rise>

        {captureMissing ? <Banner text={CAPTURE_UNAVAILABLE_MESSAGE} tone="red" testID="capture-unavailable" /> : null}

        <Rise index={1}>
          <PermissionCard
            icon={Notification03Icon}
            title={t.notificationsTitle}
            body={t.notificationsBody}
            testID="perm-notifications-card"
            active={notifications}
            activeLabel={t.active}
            activeTestID="perm-notifications-active"
          >
            <Button
              label={t.notificationsOpen}
              onPress={openNotificationSettings}
              testID="perm-notifications-open"
              variant="secondary"
              compact
              disabled={captureMissing}
            />
            {openedNotificationSettings ? (
              <Banner text={t.notificationsRestricted} testID="perm-notifications-restricted" />
            ) : null}
          </PermissionCard>
        </Rise>

        <Rise index={2}>
          <PermissionCard
            icon={Message01Icon}
            title={t.smsTitle}
            body={t.smsBody}
            testID="perm-sms-card"
            active={sms}
            activeLabel={t.active}
            activeTestID="perm-sms-active"
          >
            {smsBlocked ? (
              <>
                <Banner text={t.smsDeniedTwice} testID="perm-sms-blocked" />
                <Button
                  label={t.smsOpenAppSettings}
                  onPress={() => safeOpen((capture) => capture.openAppSettings())}
                  testID="perm-sms-app-settings"
                  variant="secondary"
                  compact
                />
              </>
            ) : (
              <Button
                label={t.smsOpen}
                onPress={() => setDisclosureOpen(true)}
                testID="perm-sms-open"
                variant="secondary"
                compact
                loading={requestingSms}
                disabled={captureMissing}
              />
            )}
          </PermissionCard>
        </Rise>

        {showKeepAlive && keepAlive !== null ? (
          <Rise index={3}>
            <PermissionCard
              icon={BatteryCharging01Icon}
              title={t.keepAliveTitle}
              body={t.keepAliveBody}
              testID="perm-keepalive-card"
            >
              <Button
                label={t.batteryOpen}
                onPress={() => {
                  setBatteryOpened(true);
                  safeOpen((capture) => capture.openBatterySettings());
                }}
                testID="perm-battery-open"
                variant="secondary"
                compact
              />
              {batteryOpened ? <Text style={tipo.detalle}>{t.batteryHelp}</Text> : null}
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
                    compact
                  />
                  {autostartOpened ? <Text style={tipo.detalle}>{t.autostartHelp}</Text> : null}
                </>
              ) : null}
              <Button
                label={t.keepAliveDone}
                onPress={() => setKeepAliveDone(true)}
                testID="perm-keepalive-done"
                variant="quiet"
                compact
              />
            </PermissionCard>
          </Rise>
        ) : null}
      </Screen>

      <Sheet visible={disclosureOpen} onClose={() => setDisclosureOpen(false)} testID="sms-disclosure">
        <Text style={tipo.seccion} maxFontSizeMultiplier={1.3} accessibilityRole="header">
          {t.smsTitle}
        </Text>
        <Text style={tipo.cuerpoMedio}>{t.disclosureDoTitle}</Text>
        <Text style={tipo.detalle}>{t.disclosureDo}</Text>
        <Text style={tipo.cuerpoMedio}>{t.disclosureDontTitle}</Text>
        <Text style={[tipo.detalle, styles.lastParagraph]}>{t.disclosureDont}</Text>
        <Button label={t.disclosureContinue} onPress={() => void requestSms()} testID="sms-disclosure-continue" />
        <Button
          label={t.disclosureLater}
          onPress={() => setDisclosureOpen(false)}
          testID="sms-disclosure-later"
          variant="secondary"
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  intro: { gap: espacio.m, marginBottom: espacio.s },
  lastParagraph: { marginBottom: espacio.s },
});
