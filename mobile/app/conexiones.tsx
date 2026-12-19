import { BankIcon, Mail01Icon, SmartPhone01Icon, SmartPhone02Icon } from "@hugeicons/core-free-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text } from "react-native";

import { getBankNames, getDashboard, getDevices } from "../src/panel-api";
import { readPermissions } from "../src/permissions";
import { espacio, tipo } from "../src/tema";
import { texts } from "../src/texts";
import { NavCard, Rise, Screen, TopBar } from "../src/ui";

const t = texts.connections;

type Remote = { gmail: boolean | null; banks: string[] | null; devices: number | null };

export default function ConnectionsScreen() {
  const [permissions, setPermissions] = useState(() => readPermissions());
  const [remote, setRemote] = useState<Remote>({ gmail: null, banks: null, devices: null });

  useFocusEffect(
    useCallback(() => {
      setPermissions(readPermissions());
      void getDashboard()
        .then((dashboard) => setRemote((current) => ({ ...current, gmail: dashboard.gmailConnected })))
        .catch(() => undefined);
      void getBankNames()
        .then((banks) => setRemote((current) => ({ ...current, banks })))
        .catch(() => undefined);
      void getDevices()
        .then((devices) => setRemote((current) => ({ ...current, devices: devices.length })))
        .catch(() => undefined);
    }, []),
  );

  const phoneOk = permissions.notifications && permissions.sms;

  return (
    <Screen gap={espacio.base}>
      <Rise index={0}>
        <TopBar title={t.title} onBack={() => router.back()} />
      </Rise>
      <Rise index={1}>
        <Text style={tipo.detalle}>{t.intro}</Text>
      </Rise>
      <Rise index={2}>
        <NavCard
          icon={SmartPhone01Icon}
          title={t.phoneTitle}
          body={t.phoneBody}
          badge={phoneOk ? t.phoneOk : t.phoneMissing}
          badgeTone={phoneOk ? "green" : "amber"}
          onPress={() => router.push("/este-celular")}
          testID="connections-phone"
          highlight={!phoneOk}
        />
      </Rise>
      <Rise index={3}>
        <NavCard
          icon={Mail01Icon}
          title={t.gmailTitle}
          body={t.gmailBody}
          badge={remote.gmail === null ? t.unknown : remote.gmail ? t.gmailOn : t.gmailOff}
          badgeTone={remote.gmail === true ? "green" : "gray"}
          testID="connections-gmail"
        />
      </Rise>
      <Rise index={4}>
        <NavCard
          icon={BankIcon}
          title={t.banksTitle}
          body={remote.banks === null ? t.unknown : t.banksBody(remote.banks)}
          badge={remote.banks === null ? t.unknown : remote.banks.length === 0 ? t.banksNone : t.banksCount(remote.banks.length)}
          badgeTone={remote.banks !== null && remote.banks.length > 0 ? "green" : "gray"}
          onPress={() => router.push("/bancos")}
          testID="connections-banks"
        />
      </Rise>
      <Rise index={5} style={styles.last}>
        <NavCard
          icon={SmartPhone02Icon}
          title={t.devicesTitle}
          body={t.devicesBody}
          badge={remote.devices === null ? t.unknown : t.devicesCount(remote.devices)}
          badgeTone={remote.devices !== null && remote.devices > 0 ? "green" : "gray"}
          testID="connections-devices"
        />
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  last: { marginBottom: espacio.l },
});
