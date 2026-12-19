import { ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon, WifiDisconnected01Icon } from "@hugeicons/core-free-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { formatBogotaDateTime, formatCop } from "../format";
import type { Payment } from "../panel-api";
import { color, espacio, radio, tipo } from "../tema";
import { paymentStatusLabel, texts } from "../texts";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Icon, IconTile, type IconShape } from "./Icon";

const t = texts.panel;

type TopBarProps = { title: string; onBack: () => void; right?: ReactNode; close?: boolean };

export function TopBar({ title, onBack, right, close = false }: TopBarProps) {
  return (
    <View style={styles.topBar}>
      <Pressable
        onPress={onBack}
        style={styles.round}
        accessibilityRole="button"
        accessibilityLabel={close ? t.close : t.back}
        testID="top-back"
        hitSlop={8}
      >
        <Icon icon={close ? Cancel01Icon : ArrowLeft01Icon} />
      </Pressable>
      <Text style={[tipo.seccion, styles.topTitle]} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      <View style={styles.topRight}>{right}</View>
    </View>
  );
}

type ChipProps = { label: string; selected?: boolean; onPress: () => void; testID: string; icon?: IconShape };

export function Chip({ label, selected = false, onPress, testID, icon }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, selected ? styles.chipOn : null, pressed && !selected ? styles.pressed : null]}
    >
      {icon !== undefined ? <Icon icon={icon} tint={selected ? color.paper : color.ink} small /> : null}
      <Text style={[tipo.insignia, { color: selected ? color.paper : color.ink }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

type QuickActionProps = { icon: IconShape; label: string; onPress: () => void; testID: string; count?: number };

export function QuickAction({ icon, label, onPress, testID, count = 0 }: QuickActionProps) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
      style={({ pressed }) => [styles.quick, pressed ? styles.pressed : null]}
    >
      <View style={styles.quickTop}>
        <IconTile icon={icon} />
        {count > 0 ? (
          <View style={styles.counter} testID={`${testID}-count`}>
            <Text style={[tipo.insignia, styles.counterText]}>{count}</Text>
          </View>
        ) : null}
      </View>
      <Text style={tipo.cuerpoMedio} numberOfLines={2} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </Pressable>
  );
}

type PaymentRowProps = { payment: Payment; onPress: () => void; testID: string };

export function PaymentRow({ payment, onPress, testID }: PaymentRowProps) {
  const status = paymentStatusLabel(payment.status, payment.origin);
  const name = payment.payerName ?? t.noName;
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${formatCop(payment.amount)}, ${status.label}`}
      style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]}
    >
      <View style={styles.side}>
        <Text style={[tipo.cuerpoMedio, payment.payerName === null ? styles.soft : null]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[tipo.detalle, styles.tabular]} numberOfLines={1}>
          {[payment.bankLabel, formatBogotaDateTime(payment.occurredAt)].filter(Boolean).join(" · ")}
        </Text>
      </View>
      <View style={[styles.side, styles.end]}>
        <Text style={tipo.cifra}>{formatCop(payment.amount)}</Text>
        <Badge label={status.label} tone={status.tone} testID={`${testID}-status`} />
      </View>
    </Pressable>
  );
}

type DataRowProps = { icon: IconShape; label: string; value: string; testID?: string; mono?: boolean };

export function DataRow({ icon, label, value, testID, mono = false }: DataRowProps) {
  return (
    <View style={styles.dataRow} testID={testID}>
      <View style={styles.dataLabel}>
        <Icon icon={icon} tint={color.inkSoft} small />
        <Text style={tipo.detalle}>{label}</Text>
      </View>
      <Text style={[mono ? tipo.cifra : tipo.cuerpoMedio, styles.dataValue]} numberOfLines={2} selectable>
        {value}
      </Text>
    </View>
  );
}

type EmptyStateProps = {
  title: string;
  body?: string;
  onRetry?: () => void;
  testID: string;
  icon?: IconShape;
  style?: StyleProp<ViewStyle>;
};

export function EmptyState({ title, body, onRetry, testID, icon = WifiDisconnected01Icon, style }: EmptyStateProps) {
  return (
    <View style={[styles.empty, style]} testID={testID}>
      <View style={styles.emptyIcon}>
        <Icon icon={icon} tint={color.inkSoft} />
      </View>
      <Text style={[tipo.cuerpoMedio, styles.center]}>{title}</Text>
      {body !== undefined ? <Text style={[tipo.detalle, styles.center]}>{body}</Text> : null}
      {onRetry !== undefined ? (
        <Button label={t.retry} onPress={onRetry} testID={`${testID}-retry`} variant="secondary" compact style={styles.retry} />
      ) : null}
    </View>
  );
}

type NavCardProps = {
  icon: IconShape;
  title: string;
  body: string;
  badge: string | null;
  badgeTone?: "green" | "amber" | "gray" | "red";
  onPress?: () => void;
  testID: string;
  highlight?: boolean;
};

export function NavCard({ icon, title, body, badge, badgeTone = "gray", onPress, testID, highlight = false }: NavCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={onPress === undefined}
      testID={testID}
      accessibilityRole={onPress !== undefined ? "button" : undefined}
      style={({ pressed }) => [styles.navCard, highlight ? styles.navHighlight : null, pressed ? styles.pressed : null]}
    >
      <IconTile icon={icon} />
      <View style={styles.navText}>
        {badge !== null ? <Badge label={badge} tone={badgeTone} testID={`${testID}-badge`} /> : null}
        <Text style={tipo.seccion} maxFontSizeMultiplier={1.3}>
          {title}
        </Text>
        <Text style={tipo.detalle}>{body}</Text>
      </View>
      {onPress !== undefined ? <Icon icon={ArrowRight01Icon} tint={color.inkSoft} /> : null}
    </Pressable>
  );
}

export function SectionTitle({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={tipo.seccion} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
        {children}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 48 },
  round: {
    width: 44,
    height: 44,
    borderRadius: radio.insignia,
    backgroundColor: color.card,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: { flex: 1 },
  topRight: { flexShrink: 0 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.xs,
    minHeight: 40,
    paddingHorizontal: espacio.base,
    borderRadius: radio.insignia,
    backgroundColor: color.sand,
  },
  chipOn: { backgroundColor: color.ink },
  pressed: { opacity: 0.7 },
  quick: {
    width: 150,
    minHeight: 124,
    backgroundColor: color.card,
    borderRadius: radio.panel,
    padding: espacio.base,
    gap: espacio.m,
    justifyContent: "space-between",
  },
  quickTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  counter: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: radio.insignia,
    backgroundColor: color.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  counterText: { color: color.card },
  row: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: espacio.m,
    paddingVertical: espacio.m,
  },
  rowPressed: { backgroundColor: color.sand },
  side: { gap: espacio.xs, flexShrink: 1 },
  end: { alignItems: "flex-end", flexShrink: 0 },
  soft: { color: color.inkSoft },
  tabular: { fontVariant: ["tabular-nums"] },
  dataRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: espacio.m,
    minHeight: 48,
    paddingVertical: espacio.s,
  },
  dataLabel: { flexDirection: "row", alignItems: "center", gap: espacio.s, flexShrink: 0 },
  dataValue: { flexShrink: 1, textAlign: "right" },
  empty: { alignItems: "center", gap: espacio.s, paddingVertical: espacio.xl, paddingHorizontal: espacio.base },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: radio.insignia,
    backgroundColor: color.sand,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: espacio.xs,
  },
  center: { textAlign: "center" },
  retry: { marginTop: espacio.s, alignSelf: "center" },
  navCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.base,
    backgroundColor: color.card,
    borderRadius: radio.panel,
    padding: espacio.l,
  },
  navHighlight: { borderWidth: 2, borderColor: color.indigo },
  navText: { flex: 1, gap: espacio.xs },
  sectionTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m },
});
