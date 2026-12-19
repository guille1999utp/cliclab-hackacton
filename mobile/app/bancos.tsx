import { Add01Icon, BankIcon, Delete02Icon } from "@hugeicons/core-free-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { BANKS } from "../src/banks";
import { PanelError, addAccount, getAccounts, getBanks, removeAccount, type BankOption, type ReceivingAccount } from "../src/panel-api";
import { color, espacio, radio, tipo } from "../src/tema";
import { texts } from "../src/texts";
import { BankLogo, Button, Card, Divider, EmptyState, Field, Icon, Rise, Screen, Sheet, Skeleton, TopBar, softHaptic, useToast } from "../src/ui";

const t = texts.banks;

type LoadState = "loading" | "ready" | "unavailable" | "error";

const LAST4 = /^\d{4}$/;

const failureText = (cause: unknown): string => {
  if (cause instanceof PanelError) {
    if (cause.apiMessage !== null) return cause.apiMessage;
    if (cause.code === "UNAVAILABLE") return texts.panel.unavailable;
    if (cause.code === "NETWORK") return texts.errors.network;
  }
  return texts.errors.server;
};

export default function BanksScreen() {
  const toast = useToast();
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [accounts, setAccounts] = useState<ReceivingAccount[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<ReceivingAccount | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [nextBanks, nextAccounts] = await Promise.all([getBanks(), getAccounts()]);
      setBanks(nextBanks);
      setAccounts(nextAccounts);
      setState("ready");
    } catch (cause) {
      setState(cause instanceof PanelError && cause.code === "UNAVAILABLE" ? "unavailable" : "error");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const bankFor = (key: string): { nombre: string; color: string | null } => {
    const bank = banks.find((item) => item.key === key) ?? BANKS.find((item) => item.key === key);
    return bank !== undefined ? { nombre: bank.nombre, color: bank.color.length > 0 ? bank.color : null } : { nombre: key, color: null };
  };

  const confirmRemove = async () => {
    if (removing === null) return;
    setBusy(true);
    try {
      await removeAccount(removing.id);
      softHaptic();
      toast.show(t.removed);
    } catch (cause) {
      if (cause instanceof PanelError && cause.code === "NOT_FOUND") toast.show(cause.apiMessage ?? t.alreadyGone, "error");
      else toast.show(failureText(cause), "error");
    } finally {
      setBusy(false);
      setRemoving(null);
      void load();
    }
  };

  return (
    <>
      <Screen
        gap={espacio.base}
        footer={
          state === "ready" ? (
            <Button label={t.add} icon={Add01Icon} onPress={() => setAddOpen(true)} testID="banks-add" />
          ) : undefined
        }
      >
        <Rise index={0}>
          <TopBar title={t.title} onBack={() => router.back()} />
        </Rise>
        <Rise index={1}>
          <Text style={tipo.detalle}>{t.intro}</Text>
        </Rise>
        <Rise index={2}>
          <Card style={styles.list} testID="banks-list">
            {state === "loading" ? (
              <View style={styles.skeletons}>
                <Skeleton height={56} />
                <Skeleton height={56} />
              </View>
            ) : state === "unavailable" ? (
              <EmptyState title={texts.panel.unavailable} body={texts.panel.unavailableBody} onRetry={() => void load()} testID="banks-unavailable" />
            ) : state === "error" ? (
              <EmptyState title={texts.panel.loadFailed} onRetry={() => void load()} testID="banks-error" />
            ) : accounts.length === 0 ? (
              <EmptyState title={t.empty} body={t.emptyBody} icon={BankIcon} testID="banks-empty" />
            ) : (
              accounts.map((account, index) => {
                const bank = bankFor(account.bankKey);
                const detail = [account.last4 !== null ? t.endsIn(account.last4) : null, account.label].filter(Boolean).join(" · ");
                return (
                  <View key={account.id}>
                    {index > 0 ? <Divider /> : null}
                    <View style={styles.row} testID={`banks-item-${index}`}>
                      <BankLogo bankKey={account.bankKey} name={bank.nombre} bankColor={bank.color} />
                      <View style={styles.rowText}>
                        <Text style={tipo.cuerpoMedio} numberOfLines={1}>
                          {bank.nombre}
                        </Text>
                        {detail.length > 0 ? (
                          <Text style={[tipo.detalle, styles.tabular]} numberOfLines={1}>
                            {detail}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable
                        onPress={() => setRemoving(account)}
                        testID={`banks-remove-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={t.remove(bank.nombre)}
                        hitSlop={8}
                        style={({ pressed }) => [styles.remove, pressed ? styles.pressed : null]}
                      >
                        <Icon icon={Delete02Icon} tint={color.inkSoft} />
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        </Rise>
      </Screen>

      <Sheet visible={removing !== null} onClose={() => setRemoving(null)} testID="bank-remove-sheet">
        <Text style={tipo.seccion} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
          {t.removeTitle}
        </Text>
        <Text style={[tipo.cuerpo, styles.sheetText]}>{t.removeBody}</Text>
        <Button label={t.removeYes} onPress={() => void confirmRemove()} testID="bank-remove-confirm" variant="danger" icon={Delete02Icon} loading={busy} />
        <Button label={t.removeCancel} onPress={() => setRemoving(null)} testID="bank-remove-cancel" variant="secondary" />
      </Sheet>

      <AddBankSheet
        visible={addOpen}
        banks={banks}
        onClose={() => setAddOpen(false)}
        onAdded={(account) => {
          Keyboard.dismiss();
          setAccounts((current) => [...current, account]);
          setAddOpen(false);
          softHaptic();
          toast.show(t.added);
          void load();
        }}
      />
    </>
  );
}

type AddBankSheetProps = {
  visible: boolean;
  banks: BankOption[];
  onClose: () => void;
  onAdded: (account: ReceivingAccount) => void;
};

function AddBankSheet({ visible, banks, onClose, onAdded }: AddBankSheetProps) {
  const { height } = useWindowDimensions();
  const [selected, setSelected] = useState<string | null>(null);
  const [last4, setLast4] = useState("");
  const [label, setLabel] = useState("");
  const [last4Error, setLast4Error] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSelected(null);
    setLast4("");
    setLabel("");
    setLast4Error(null);
    setFormError(null);
    const shown = Keyboard.addListener("keyboardDidShow", () => setKeyboardOpen(true));
    const gone = Keyboard.addListener("keyboardDidHide", () => setKeyboardOpen(false));
    return () => {
      shown.remove();
      gone.remove();
      setKeyboardOpen(false);
    };
  }, [visible]);

  const bank = banks.find((item) => item.key === selected) ?? null;

  const save = async () => {
    if (bank === null) {
      setFormError(t.pickFirst);
      return;
    }
    const digits = bank.pideUltimos4 ? last4.trim() : "";
    if (digits.length > 0 && !LAST4.test(digits)) {
      setLast4Error(t.last4Invalid);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const account = await addAccount({ bankKey: bank.key, last4: digits.length > 0 ? digits : null, label: label.trim() || null });
      onAdded(account);
    } catch (cause) {
      setFormError(failureText(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} testID="bank-add-sheet">
      <Text style={tipo.seccion} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
        {t.addTitle}
      </Text>
      <Text style={tipo.detalle}>{t.pickBank}</Text>
      <ScrollView
        style={{ maxHeight: height * (keyboardOpen ? 0.12 : 0.3) }}
        contentContainerStyle={styles.options}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        testID="bank-options"
      >
        {banks.map((option) => {
          const on = option.key === selected;
          return (
            <Pressable
              key={option.key}
              onPress={() => {
                setSelected(option.key);
                setFormError(null);
                setLast4Error(null);
              }}
              testID={`bank-option-${option.key}`}
              accessibilityRole="button"
              accessibilityLabel={option.nombre}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.option, on ? styles.optionOn : null, pressed && !on ? styles.pressed : null]}
            >
              <BankLogo bankKey={option.key} name={option.nombre} bankColor={option.color.length > 0 ? option.color : null} size={24} />
              <Text style={[tipo.insignia, { color: on ? color.paper : color.ink }]} numberOfLines={1}>
                {option.nombre}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {bank?.pideUltimos4 === true ? (
        <Field
          label={t.last4}
          error={last4Error}
          errorTestID="bank-last4-error"
          testID="bank-last4"
          value={last4}
          onChangeText={(next) => {
            setLast4(next.replace(/\D/g, "").slice(0, 4));
            setLast4Error(null);
          }}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="0000"
        />
      ) : null}
      <Field
        label={t.label}
        error={null}
        errorTestID="bank-label-error"
        testID="bank-label"
        value={label}
        onChangeText={setLabel}
        maxLength={40}
        placeholder={t.labelPlaceholder}
      />
      {formError !== null ? (
        <Text style={[tipo.detalle, styles.error]} testID="bank-error" accessibilityLiveRegion="polite">
          {formError}
        </Text>
      ) : null}
      <Button label={t.save} onPress={() => void save()} testID="bank-save" loading={saving} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: espacio.xs, gap: 0 },
  skeletons: { gap: espacio.m, paddingVertical: espacio.m },
  row: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: espacio.m, paddingVertical: espacio.m },
  rowText: { flex: 1, gap: 2 },
  tabular: { fontVariant: ["tabular-nums"] },
  remove: { width: 44, height: 44, borderRadius: radio.insignia, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7 },
  sheetText: { color: color.inkSoft, marginBottom: espacio.s },
  options: { flexDirection: "row", flexWrap: "wrap", gap: espacio.s },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.s,
    minHeight: 44,
    paddingLeft: espacio.s,
    paddingRight: espacio.base,
    borderRadius: radio.insignia,
    backgroundColor: color.sand,
  },
  optionOn: { backgroundColor: color.ink },
  error: { color: color.danger },
});
