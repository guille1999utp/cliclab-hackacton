import {
  BankIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Tick02Icon,
  Clock01Icon,
  HashtagIcon,
  Mail01Icon,
  Message01Icon,
  Notification03Icon,
  SmartPhone01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { formatBogotaDateTime, formatBogotaLong, formatCop } from "../../src/format";
import { PanelError, approvePayment, getPayment, receiptSource, type ImageSource, type PaymentDetail } from "../../src/panel-api";
import { color, espacio, estado, radio, tipo } from "../../src/tema";
import { paymentStatusLabel, texts } from "../../src/texts";
import {
  Badge,
  Button,
  Card,
  DataRow,
  Divider,
  EmptyState,
  Icon,
  IconTile,
  Rise,
  Screen,
  Sheet,
  Skeleton,
  TopBar,
  softHaptic,
  useToast,
  type IconShape,
} from "../../src/ui";

const t = texts.payment;

const CHANNEL_ICON: Record<string, IconShape> = {
  EMAIL: Mail01Icon,
  SMS: Message01Icon,
  PUSH: Notification03Icon,
  SIMULATED: SmartPhone01Icon,
};

const phraseFor = (payment: PaymentDetail): string => {
  if (payment.status === "VERIFIED") return t.phraseVerified;
  if (payment.status === "NOT_FOUND") return t.phraseNotFound;
  return payment.origin === "BANK" ? t.phraseUnconfirmed : t.phrasePending;
};

const destinationOf = (payment: PaymentDetail): string => {
  const last4 =
    payment.destinationLast4 !== null && !(payment.accountLabel ?? "").includes(payment.destinationLast4)
      ? `*${payment.destinationLast4}`
      : null;
  return [payment.accountLabel, last4].filter((part): part is string => part !== null).join(" ") || "–";
};

type LoadState = "loading" | "ready" | "unavailable" | "missing" | "error";

function Moment({ title, time, done, last = false, children }: { title: string; time: string | null; done: boolean; last?: boolean; children?: ReactNode }) {
  return (
    <View style={styles.moment}>
      <View style={styles.rail}>
        <View style={[styles.dot, done ? styles.dotDone : styles.dotOpen]}>
          {done ? <Icon icon={Tick02Icon} small tint={color.lime} /> : null}
        </View>
        {last ? null : <View style={styles.railLine} />}
      </View>
      <View style={[styles.momentBody, last ? null : styles.momentGap]}>
        <View style={styles.momentHead}>
          <Text style={[tipo.cuerpoMedio, styles.momentTitle]}>{title}</Text>
          {time !== null ? <Text style={tipo.detalle}>{formatBogotaDateTime(time)}</Text> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

function ReceiptImage({ url }: { url: string }) {
  const [source, setSource] = useState<ImageSource | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    receiptSource(url)
      .then((next) => alive && setSource(next))
      .catch(() => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, [url]);

  if (state === "error") return <Text style={tipo.detalle} testID="payment-receipt-error">{t.receiptFailed}</Text>;

  return (
    <>
      <Pressable
        onPress={() => state === "ok" && setOpen(true)}
        style={styles.receiptBox}
        accessibilityRole="imagebutton"
        accessibilityLabel={t.receiptOpen}
        testID="payment-receipt"
      >
        {source !== null ? (
          <Image source={source} style={styles.receiptImage} resizeMode="contain" onLoad={() => setState("ok")} onError={() => setState("error")} />
        ) : null}
        {state === "loading" ? <ActivityIndicator style={StyleSheet.absoluteFill} color={color.inkSoft} /> : null}
      </Pressable>
      <Modal visible={open} onRequestClose={() => setOpen(false)} animationType="fade" transparent statusBarTranslucent>
        <View style={styles.viewer}>
          {source !== null ? <Image source={source} style={styles.viewerImage} resizeMode="contain" /> : null}
          <Pressable onPress={() => setOpen(false)} style={styles.viewerClose} accessibilityRole="button" accessibilityLabel={t.receiptClose} testID="payment-receipt-close">
            <Icon icon={Cancel01Icon} tint={color.ink} />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

export default function PaymentScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const [payment, setPayment] = useState<PaymentDetail | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [approving, setApproving] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      setPayment(await getPayment(id));
      setState("ready");
    } catch (cause) {
      if (cause instanceof PanelError && cause.code === "UNAVAILABLE") setState("unavailable");
      else if (cause instanceof PanelError && cause.code === "NOT_FOUND") setState("missing");
      else setState("error");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const approve = async () => {
    setApproving(true);
    try {
      await approvePayment(id);
      softHaptic();
      toast.show(t.confirmed);
    } catch (cause) {
      if (cause instanceof PanelError && cause.code === "CONFLICT") toast.show(t.alreadyVerified);
      else if (cause instanceof PanelError && cause.code === "UNAVAILABLE") toast.show(texts.panel.unavailable, "error");
      else toast.show(cause instanceof PanelError && cause.code === "NETWORK" ? texts.errors.network : texts.errors.server, "error");
    } finally {
      setApproving(false);
      setConfirmOpen(false);
      await load();
    }
  };

  const status = payment !== null ? paymentStatusLabel(payment.status, payment.origin) : null;
  const canConfirm = payment !== null && payment.status !== "VERIFIED";
  const channels = payment !== null ? [...new Set(payment.notices.map((notice) => notice.channel))] : [];

  return (
    <>
      <Screen
        gap={espacio.l}
        footer={
          canConfirm ? (
            <Button label={t.confirm} onPress={() => setConfirmOpen(true)} testID="payment-confirm" icon={CheckmarkCircle02Icon} />
          ) : undefined
        }
      >
        <Rise index={0}>
          <TopBar title="" onBack={() => router.back()} close right={status !== null ? <Badge label={status.label} tone={status.tone} testID="payment-status" /> : null} />
        </Rise>

        {state === "loading" ? (
          <View style={styles.skeletons}>
            <Skeleton height={48} width="60%" />
            <Skeleton height={24} width="50%" />
            <Skeleton height={220} rounded="panel" />
          </View>
        ) : state === "unavailable" ? (
          <EmptyState title={texts.panel.unavailable} body={texts.panel.unavailableBody} onRetry={() => void load()} testID="payment-unavailable" />
        ) : state === "missing" ? (
          <EmptyState title={t.notFound} testID="payment-missing" />
        ) : state === "error" || payment === null ? (
          <EmptyState title={texts.panel.loadFailed} onRetry={() => void load()} testID="payment-error" />
        ) : (
          <>
            <Rise index={1} style={styles.hero}>
              <Text style={tipo.monto} testID="payment-amount" adjustsFontSizeToFit numberOfLines={1}>
                {formatCop(payment.amount)}
              </Text>
              <Text style={[tipo.seccion, payment.payerName === null ? styles.soft : null]} testID="payment-payer">
                {payment.payerName ?? texts.panel.noName}
              </Text>
              <Text style={tipo.detalle}>{formatBogotaLong(payment.occurredAt)}</Text>
              <Text style={[tipo.cuerpo, styles.phrase]} testID="payment-phrase">
                {phraseFor(payment)}
              </Text>
            </Rise>

            <Rise index={2} style={styles.section}>
              <Text style={[tipo.insignia, styles.overline]}>{t.dataTitle.toUpperCase()}</Text>
              <Card style={styles.card}>
                <DataRow icon={BankIcon} label={t.bank} value={payment.bankLabel ?? "–"} testID="payment-bank" />
                <Divider />
                <DataRow icon={Wallet01Icon} label={t.destination} value={destinationOf(payment)} />
                <Divider />
                <DataRow icon={HashtagIcon} label={t.reference} value={payment.reference ?? "–"} mono testID="payment-reference" />
                {payment.verifiedAt !== null ? (
                  <>
                    <Divider />
                    <DataRow icon={Clock01Icon} label={t.confirmedAt} value={formatBogotaDateTime(payment.verifiedAt)} testID="payment-verified-at" />
                  </>
                ) : null}
              </Card>
            </Rise>

            <Rise index={3} style={styles.section}>
              <Text style={[tipo.insignia, styles.overline]}>{t.howTitle.toUpperCase()}</Text>
              <Card style={styles.card} testID="payment-channels">
                {channels.length === 0 ? (
                  <Text style={[tipo.detalle, styles.noNotice]}>{t.noNotices}</Text>
                ) : (
                  channels.map((channel, index) => (
                    <View key={channel}>
                      {index > 0 ? <Divider /> : null}
                      <View style={styles.channel} testID={`payment-channel-${channel}`}>
                        <IconTile icon={CHANNEL_ICON[channel] ?? Notification03Icon} />
                        <View style={styles.channelText}>
                          <Text style={tipo.cuerpoMedio}>{t.channels[channel] ?? channel}</Text>
                          <Text style={tipo.detalle}>{t.bankTold}</Text>
                        </View>
                        <Icon icon={CheckmarkCircle02Icon} tint={estado.ok.dot} />
                      </View>
                    </View>
                  ))
                )}
              </Card>
              {channels.length >= 2 ? (
                <Text style={tipo.detalle} testID="payment-two-ways">
                  {t.twoWays}
                </Text>
              ) : null}
            </Rise>

            <Rise index={4} style={styles.section}>
              <Text style={[tipo.insignia, styles.overline]}>{t.timelineTitle.toUpperCase()}</Text>
              <Card style={styles.timeline} testID="payment-timeline">
                {payment.origin !== "BANK" ? (
                  <Moment title={t.receiptReceived} time={payment.createdAt} done>
                    <Text style={tipo.detalle}>{t.receiptFrom(payment.origin, payment.reportedByName)}</Text>
                  </Moment>
                ) : null}
                {payment.notices.map((notice) => (
                  <Moment key={notice.id} title={t.noticeBy(t.noticeChannels[notice.channel] ?? notice.channel)} time={notice.receivedAt} done>
                    {notice.excerpt !== null ? (
                      <Text style={[tipo.detalle, styles.excerpt]} testID={`payment-excerpt-${notice.id}`}>
                        {notice.excerpt}
                      </Text>
                    ) : null}
                  </Moment>
                ))}
                <Moment
                  title={payment.status === "VERIFIED" && payment.notices.length === 0 ? t.approvedByHand : (status?.label ?? "")}
                  time={payment.status === "VERIFIED" ? payment.verifiedAt : null}
                  done={payment.status === "VERIFIED"}
                  last
                />
              </Card>
            </Rise>

            <Rise index={5} style={styles.section}>
              <Text style={[tipo.insignia, styles.overline]}>{t.receiptTitle.toUpperCase()}</Text>
              {payment.receiptUrl !== null ? (
                <ReceiptImage url={payment.receiptUrl} />
              ) : (
                <Text style={tipo.detalle} testID="payment-receipt-none">
                  {payment.origin === "BANK" ? t.receiptNone : t.receiptNotSaved}
                </Text>
              )}
            </Rise>
          </>
        )}
      </Screen>

      <Sheet visible={confirmOpen} onClose={() => setConfirmOpen(false)} testID="confirm-sheet">
        <Text style={tipo.seccion} accessibilityRole="header">
          {t.confirmTitle}
        </Text>
        <Text style={[tipo.cuerpo, styles.sheetText]}>{channels.length > 0 ? t.confirmBody : t.confirmBodyNoNotice}</Text>
        <Button label={t.confirmYes} onPress={() => void approve()} testID="confirm-yes" loading={approving} />
        <Button label={t.confirmCancel} onPress={() => setConfirmOpen(false)} testID="confirm-cancel" variant="secondary" />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  skeletons: { gap: espacio.m },
  hero: { gap: espacio.xs },
  soft: { color: color.inkSoft },
  phrase: { marginTop: espacio.s, color: color.inkSoft },
  section: { gap: espacio.s },
  overline: { color: color.inkSoft, letterSpacing: 1 },
  card: { paddingVertical: espacio.xs, gap: 0 },
  channel: { flexDirection: "row", alignItems: "center", gap: espacio.m, paddingVertical: espacio.m },
  channelText: { flex: 1, gap: 2 },
  noNotice: { paddingVertical: espacio.m },
  sheetText: { color: color.inkSoft, marginBottom: espacio.s },
  timeline: { paddingVertical: espacio.l, gap: 0 },
  moment: { flexDirection: "row", gap: espacio.m },
  rail: { alignItems: "center", width: 24 },
  dot: { width: 24, height: 24, borderRadius: radio.insignia, alignItems: "center", justifyContent: "center" },
  dotDone: { backgroundColor: color.ink },
  dotOpen: { borderWidth: 2, borderColor: color.line, backgroundColor: color.paper },
  railLine: { flex: 1, width: 2, backgroundColor: color.line, marginVertical: 2 },
  momentBody: { flex: 1, gap: espacio.xs },
  momentGap: { paddingBottom: espacio.l },
  momentHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: espacio.s },
  momentTitle: { flex: 1 },
  excerpt: { backgroundColor: color.paper, borderRadius: radio.campo, paddingHorizontal: espacio.m, paddingVertical: espacio.s, marginTop: espacio.xs },
  receiptBox: { height: 360, borderRadius: radio.panel, backgroundColor: color.line, overflow: "hidden" },
  receiptImage: { width: "100%", height: "100%" },
  viewer: { flex: 1, backgroundColor: color.ink, justifyContent: "center" },
  viewerImage: { width: "100%", height: "86%" },
  viewerClose: {
    position: "absolute",
    top: espacio.xxl,
    right: espacio.l,
    width: 48,
    height: 48,
    borderRadius: radio.insignia,
    backgroundColor: color.paper,
    alignItems: "center",
    justifyContent: "center",
  },
});
