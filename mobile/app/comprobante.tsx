import {
  Alert02Icon,
  ArrowDataTransferHorizontalIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Copy01Icon,
  File01Icon,
  HashtagIcon,
  HelpCircleIcon,
  Image01Icon,
  UserIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { formatBogotaLong, formatCop } from "../src/format";
import { PanelError, uploadReceipt, type Payment, type ReceiptResult } from "../src/panel-api";
import { color, espacio, estado, radio, tiempo, tipo } from "../src/tema";
import { paymentStatusLabel, texts } from "../src/texts";
import { Badge, Button, Card, DataRow, Divider, Icon, IconTile, Rise, Screen, softHaptic, type IconShape, type StatusTone } from "../src/ui";
import { ease } from "../src/ui/motion";

const t = texts.upload;
const CREEP_MS = 400;

type Verdict = { icon: IconShape; tone: StatusTone; badge: string; title: string; body: string; tip: string | null };

const r = t.results;

const verdictFor = (result: ReceiptResult): Verdict => {
  switch (result.outcome) {
    case "VERIFIED":
      return { icon: CheckmarkCircle02Icon, tone: "green", ...r.VERIFIED, tip: null };
    case "PENDING":
      return { icon: Clock01Icon, tone: "amber", ...r.PENDING, tip: null };
    case "ATTACHED": {
      const status = result.payment !== null ? paymentStatusLabel(result.payment.status, result.payment.origin) : null;
      return { icon: Image01Icon, tone: status?.tone ?? "green", ...r.ATTACHED, badge: status?.label ?? r.ATTACHED.badge, tip: null };
    }
    case "DUPLICATE":
      return { icon: Copy01Icon, tone: "red", ...(result.certain ? r.DUPLICATE : r.DUPLICATE_MAYBE), tip: null };
    case "WRONG_DESTINATION":
      return {
        icon: ArrowDataTransferHorizontalIcon,
        tone: "red",
        title: r.WRONG_DESTINATION.title,
        body: result.destination !== null ? r.WRONG_DESTINATION.bodyTo(result.destination) : r.WRONG_DESTINATION.body,
        badge: r.WRONG_DESTINATION.badge,
        tip: null,
      };
    case "REJECTED":
      return {
        icon: HelpCircleIcon,
        tone: "gray",
        title: result.title ?? r.REJECTED.title,
        body: result.text ?? r.REJECTED.body,
        badge: r.REJECTED.badge,
        tip: result.tip !== null ? `${result.tip}.` : null,
      };
  }
};

const destinationOf = (payment: Payment): string => {
  const last4 = payment.destinationLast4 !== null ? `*${payment.destinationLast4}` : null;
  return [payment.accountLabel, last4].filter((part): part is string => part !== null).join(" ") || "–";
};

const failureText = (cause: unknown): string => {
  if (!(cause instanceof PanelError)) return t.failed;
  switch (cause.code) {
    case "UNAVAILABLE":
      return texts.panel.unavailable;
    case "NETWORK":
      return texts.errors.network;
    case "TOO_LARGE":
      return t.tooLarge;
    case "EMPTY":
      return t.empty;
    default:
      return t.failed;
  }
};

const TONE_BG: Record<StatusTone, { bg: string; fg: string }> = {
  green: estado.ok,
  amber: estado.espera,
  red: estado.mal,
  gray: estado.neutro,
};

type Phase = { kind: "uploading" } | { kind: "done"; result: ReceiptResult } | { kind: "failed"; message: string };

export default function ReceiptScreen() {
  const params = useLocalSearchParams<{ uri: string; name: string; mime: string }>();
  const [phase, setPhase] = useState<Phase>({ kind: "uploading" });
  const progress = useSharedValue(0);
  const shown = useRef(0);

  const advance = useCallback(
    (value: number) => {
      shown.current = Math.max(shown.current, Math.min(1, value));
      progress.set(withTiming(shown.current, { duration: tiempo.entrada, easing: ease, reduceMotion: ReduceMotion.System }));
    },
    [progress],
  );

  const start = useCallback(async () => {
    if (typeof params.uri !== "string" || params.uri.length === 0) {
      setPhase({ kind: "failed", message: t.failed });
      return;
    }
    shown.current = 0;
    progress.set(0);
    setPhase({ kind: "uploading" });
    const creep = setInterval(() => advance(shown.current + (0.9 - shown.current) * 0.15), CREEP_MS);
    try {
      const result = await uploadReceipt(
        { uri: params.uri, name: typeof params.name === "string" ? params.name : "comprobante.jpg", mimeType: typeof params.mime === "string" ? params.mime : "image/jpeg" },
        (fraction) => advance(fraction * 0.6),
      );
      clearInterval(creep);
      advance(1);
      softHaptic();
      setTimeout(() => setPhase({ kind: "done", result }), tiempo.entrada);
    } catch (cause) {
      clearInterval(creep);
      setPhase({ kind: "failed", message: failureText(cause) });
    }
  }, [advance, params.mime, params.name, params.uri, progress]);

  useEffect(() => {
    void start();
  }, [start]);

  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  if (phase.kind === "uploading") {
    return (
      <Screen>
        <View style={styles.center} testID="receipt-uploading">
          <IconTile icon={File01Icon} />
          <Text style={[tipo.titulo, styles.centerText]}>{t.preparing}</Text>
          <Text style={[tipo.detalle, styles.centerText]}>{t.preparingHint}</Text>
          <View style={styles.track}>
            <Animated.View style={[styles.bar, barStyle]} testID="receipt-progress" />
          </View>
        </View>
      </Screen>
    );
  }

  if (phase.kind === "failed") {
    return (
      <Screen
        footer={
          <View style={styles.footer}>
            <Button label={t.tryAgain} onPress={() => void start()} testID="receipt-retry" />
            <Button label={texts.panel.close} onPress={() => router.back()} testID="receipt-close" variant="quiet" compact />
          </View>
        }
      >
        <View style={styles.center} testID="receipt-failed">
          <View style={[styles.round, { backgroundColor: estado.mal.bg }]}>
            <Icon icon={Alert02Icon} tint={estado.mal.fg} />
          </View>
          <Text style={[tipo.seccion, styles.centerText]}>{phase.message}</Text>
        </View>
      </Screen>
    );
  }

  const { result } = phase;
  const verdict = verdictFor(result);
  const tone = TONE_BG[verdict.tone];
  const { payment } = result;

  return (
    <Screen
      gap={espacio.l}
      footer={
        <View style={styles.footer}>
          <Button label={t.understood} onPress={() => router.back()} testID="receipt-ok" />
          {payment !== null ? (
            <Button
              label={result.outcome === "DUPLICATE" ? t.seeOriginal : t.seeDetail}
              onPress={() => router.replace({ pathname: "/pago/[id]", params: { id: payment.id } })}
              testID="receipt-detail"
              variant="quiet"
              compact
            />
          ) : null}
        </View>
      }
    >
      <Rise index={0} style={styles.top}>
        <View style={[styles.round, { backgroundColor: tone.bg }]}>
          <Icon icon={verdict.icon} tint={tone.fg} />
        </View>
        <Text style={[tipo.titulo, styles.centerText]} testID="receipt-title" accessibilityRole="header">
          {verdict.title}
        </Text>
        <Text style={[tipo.cuerpo, styles.centerText, styles.soft]} testID="receipt-text">
          {verdict.body}
        </Text>
        {verdict.tip !== null ? <Text style={[tipo.detalle, styles.centerText]}>{verdict.tip}</Text> : null}
      </Rise>

      <Rise index={1} style={styles.top}>
        {result.amount !== null ? (
          <>
            <Text style={tipo.detalle}>{t.amountLabel}</Text>
            <Text style={tipo.monto} testID="receipt-amount">
              {formatCop(result.amount)}
            </Text>
          </>
        ) : null}
        <View>
          <Badge label={verdict.badge} tone={verdict.tone} testID="receipt-status" />
        </View>
      </Rise>

      {payment !== null ? (
        <Rise index={2}>
          <Card style={styles.card}>
            <DataRow icon={Clock01Icon} label={t.date} value={formatBogotaLong(payment.occurredAt) || "–"} />
            <Divider />
            <DataRow icon={UserIcon} label={t.payer} value={payment.payerName ?? texts.panel.noName} />
            <Divider />
            <DataRow icon={HashtagIcon} label={texts.payment.reference} value={payment.reference ?? "–"} mono />
            <Divider />
            <DataRow icon={Wallet01Icon} label={texts.payment.destination} value={destinationOf(payment)} />
          </Card>
        </Rise>
      ) : result.destination !== null ? (
        <Rise index={2}>
          <Card style={styles.card}>
            <DataRow icon={Wallet01Icon} label={texts.payment.destination} value={result.destination} />
          </Card>
        </Rise>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: espacio.m, paddingHorizontal: espacio.base },
  centerText: { textAlign: "center" },
  soft: { color: color.inkSoft },
  track: { alignSelf: "stretch", height: 8, borderRadius: radio.insignia, backgroundColor: color.sand, overflow: "hidden", marginTop: espacio.l },
  bar: { height: 8, borderRadius: radio.insignia, backgroundColor: color.indigo },
  round: { width: 64, height: 64, borderRadius: radio.insignia, alignItems: "center", justifyContent: "center" },
  top: { alignItems: "center", gap: espacio.s, marginTop: espacio.l },
  card: { paddingVertical: espacio.xs, gap: 0 },
  footer: { gap: espacio.xs },
});
