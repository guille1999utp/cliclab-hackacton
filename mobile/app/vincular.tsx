import * as Device from "expo-device";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";

import { ApiError, pair } from "../src/api";
import { CAPTURE_UNAVAILABLE_MESSAGE, isCaptureAvailable } from "../src/capture";
import { APP_NAME } from "../src/config";
import { UNPAIRED_NOTICE_PARAM, savePairing } from "../src/pairing";
import { ServerSheet } from "../src/server-sheet";
import { color, espacio, radio, tipo } from "../src/tema";
import { texts } from "../src/texts";
import { Banner, Button, CodeInput, Logo, Screen, Spacer, enter, portadaFor, useToast } from "../src/ui";

const CODE_LENGTH = 6;
const LONG_PRESS_MS = 2000;
const REFOCUS_DELAY_MS = 120;

const errorMessage = (error: unknown): string => {
  if (!(error instanceof ApiError)) return texts.errors.server;
  switch (error.code) {
    case "INVALID_CODE":
      return texts.errors.invalidCode;
    case "RATE_LIMITED":
      return texts.errors.rateLimited;
    case "NETWORK":
      return texts.errors.network;
    default:
      return texts.errors.server;
  }
};

export default function PairScreen() {
  const params = useLocalSearchParams<{ aviso?: string }>();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [serverOpen, setServerOpen] = useState(false);
  const submitting = useRef(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const toast = useToast();
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (error === null || loading) return;
    const timer = setTimeout(() => {
      inputRef.current?.blur();
      inputRef.current?.focus();
    }, REFOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [error, loading]);

  const showUnpairedNotice = params.aviso === UNPAIRED_NOTICE_PARAM && error === null && !loading;

  const submit = async (value: string) => {
    if (value.length !== CODE_LENGTH || submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setError(null);
    try {
      const model = Device.modelName ?? "Android";
      const response = await pair(value, model, [Device.manufacturer, Device.modelName].filter(Boolean).join(" ") || null);
      await savePairing({
        token: response.deviceToken,
        businessName: response.businessName,
        webUrl: response.webUrl,
        capture: response.capture,
      });
      toast.show(texts.pair.success(response.businessName));
      router.replace("/permisos");
    } catch (cause) {
      setError(errorMessage(cause));
      setShakeKey((key) => key + 1);
      setCode("");
      inputRef.current?.focus();
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const onChangeCode = (next: string) => {
    const digits = next.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    if (error !== null) setError(null);
    if (digits.length === CODE_LENGTH) void submit(digits);
  };

  return (
    <>
      <Screen
        background={require("../assets/fondo-marca.jpg")}
        footer={
          <View style={styles.footer}>
            <Button
              label={texts.pair.submit}
              onPress={() => void submit(code)}
              testID="pair-submit"
              loading={loading}
              disabled={code.length !== CODE_LENGTH}
            />
            <View style={styles.helpBox}>
              <Text style={[tipo.detalle, styles.help]}>{texts.pair.help}</Text>
            </View>
          </View>
        }
      >
        <Animated.View entering={enter(0)} style={styles.brandRow}>
          <Pressable
            testID="pair-logo"
            accessibilityLabel="pair-logo"
            delayLongPress={LONG_PRESS_MS}
            onLongPress={() => setServerOpen(true)}
            style={styles.brand}
          >
            <Logo size={40} />
            <Text style={tipo.seccion} maxFontSizeMultiplier={1.3}>
              {APP_NAME}
            </Text>
          </Pressable>
        </Animated.View>

        <Animated.View entering={enter(1)} style={styles.intro}>
          <Text style={portadaFor(width)} maxFontSizeMultiplier={1.3} accessibilityRole="header">
            {texts.pair.title}
          </Text>
          <Text style={tipo.cuerpo}>{texts.pair.body}</Text>
        </Animated.View>

        {showUnpairedNotice ? <Banner text={texts.pair.unpairedNotice} testID="pair-notice" /> : null}
        {!isCaptureAvailable ? <Banner text={CAPTURE_UNAVAILABLE_MESSAGE} tone="red" testID="capture-unavailable" /> : null}

        <Animated.View entering={enter(2)} style={styles.codeBlock}>
          <CodeInput
            value={code}
            length={CODE_LENGTH}
            onChangeText={onChangeCode}
            hasError={error !== null}
            shakeKey={shakeKey}
            editable={!loading}
            inputRef={inputRef}
          />
          {error !== null ? (
            <View style={styles.errorBox}>
              <Text
                style={[tipo.detalle, styles.error]}
                testID="pair-error"
                accessibilityLabel="pair-error"
                accessibilityLiveRegion="polite"
              >
                {error}
              </Text>
            </View>
          ) : null}
        </Animated.View>

        <Spacer />
      </Screen>
      <ServerSheet visible={serverOpen} onClose={() => setServerOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  brandRow: { marginBottom: espacio.xl },
  brand: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: espacio.m, minHeight: 48 },
  intro: { gap: espacio.base },
  codeBlock: { gap: espacio.s, marginTop: espacio.s },
  errorBox: {
    backgroundColor: color.paper,
    borderRadius: radio.campo,
    paddingHorizontal: espacio.base,
    paddingVertical: espacio.s,
  },
  error: { color: color.danger },
  footer: { gap: espacio.m },
  helpBox: { backgroundColor: color.paper, borderRadius: radio.campo, padding: espacio.base },
  help: { color: color.ink, textAlign: "center" },
});
