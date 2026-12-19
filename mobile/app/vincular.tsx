import * as Device from "expo-device";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, pair } from "../src/api";
import { CAPTURE_UNAVAILABLE_MESSAGE, isCaptureAvailable } from "../src/capture";
import { APP_NAME } from "../src/config";
import { UNPAIRED_NOTICE_PARAM, savePairing } from "../src/pairing";
import { ServerSheet } from "../src/server-sheet";
import { texts } from "../src/texts";
import { colors, fontSize, radius, spacing } from "../src/theme";
import { useToast } from "../src/toast";
import { Banner, Button } from "../src/ui";

const CODE_LENGTH = 6;
const LONG_PRESS_MS = 2000;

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
  const [serverOpen, setServerOpen] = useState(false);
  const submitting = useRef(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const toast = useToast();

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
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable
            testID="pair-logo"
            accessibilityLabel="pair-logo"
            delayLongPress={LONG_PRESS_MS}
            onLongPress={() => setServerOpen(true)}
            style={styles.brand}
          >
            <Image source={require("../assets/icon.png")} style={styles.logo} />
            <Text style={styles.appName}>{APP_NAME}</Text>
          </Pressable>

          <Text style={styles.title}>{texts.pair.title}</Text>
          <Text style={styles.body}>{texts.pair.body}</Text>

          {showUnpairedNotice ? <Banner text={texts.pair.unpairedNotice} tone="amber" testID="pair-notice" /> : null}
          {!isCaptureAvailable ? <Banner text={CAPTURE_UNAVAILABLE_MESSAGE} tone="red" testID="capture-unavailable" /> : null}

          <TextInput
            ref={inputRef}
            testID="pair-code"
            accessibilityLabel="pair-code"
            value={code}
            onChangeText={onChangeCode}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={CODE_LENGTH}
            autoFocus
            editable={!loading}
            placeholder="000000"
            placeholderTextColor={colors.border}
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            style={[styles.codeInput, error !== null ? styles.codeInputError : null]}
          />

          {error !== null ? (
            <Text style={styles.error} testID="pair-error" accessibilityLabel="pair-error" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <Button
            label={texts.pair.submit}
            onPress={() => void submit(code)}
            testID="pair-submit"
            loading={loading}
            disabled={code.length !== CODE_LENGTH}
          />

          <Text style={styles.help}>{texts.pair.help}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
      <ServerSheet visible={serverOpen} onClose={() => setServerOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg, flexGrow: 1, justifyContent: "center" },
  brand: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: spacing.sm, padding: spacing.sm },
  logo: { width: 44, height: 44, borderRadius: radius.md },
  appName: { fontSize: fontSize.xl, fontWeight: "800", color: colors.brand },
  title: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.text, textAlign: "center" },
  body: { fontSize: fontSize.md, color: colors.textMuted, textAlign: "center", lineHeight: 22 },
  codeInput: {
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    paddingVertical: spacing.lg,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: 12,
    textAlign: "center",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  codeInputError: { borderColor: colors.red },
  error: { color: colors.red, fontSize: fontSize.sm, fontWeight: "600", textAlign: "center" },
  help: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: "center" },
});

