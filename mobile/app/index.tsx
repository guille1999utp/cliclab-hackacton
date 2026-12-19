import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { ensureNativeConfigured, loadPairing } from "../src/pairing";
import { colors } from "../src/theme";

type Target = "/vincular" | "/inicio";

export default function IndexScreen() {
  const [target, setTarget] = useState<Target | null>(null);

  useEffect(() => {
    let active = true;
    void loadPairing()
      .then(async (pairing) => {
        if (pairing !== null) await ensureNativeConfigured();
        return pairing;
      })
      .then((pairing) => {
        if (active) setTarget(pairing === null ? "/vincular" : "/inicio");
      })
      .catch(() => {
        if (active) setTarget("/vincular");
      });
    return () => {
      active = false;
    };
  }, []);

  if (target !== null) return <Redirect href={target} />;

  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.brand} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
});
