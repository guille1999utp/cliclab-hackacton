"use client";

import { AnimatePresence, motion } from "motion/react";
import { useBanks } from "@/lib/queries";
import { BankLogo } from "./bank-logo";
import { Chip } from "./chip";
import { Skeleton } from "./states";

/** Bancos elegidos → últimos 4 dígitos (vacío si no los puso). */
export type BankSelection = Record<string, string>;

export function BankPicker({ value, onChange, single = false, withLast4 = true }: { value: BankSelection; onChange: (value: BankSelection) => void; single?: boolean; withLast4?: boolean }) {
  const { data, isPending } = useBanks();
  if (isPending) {
    return (
      <div className="flex flex-wrap gap-2">
        {[96, 120, 132, 104, 148, 112].map((width, i) => (
          <div key={i} style={{ width }}><Skeleton className="h-12 rounded-2xl" /></div>
        ))}
      </div>
    );
  }
  const banks = data ?? [];
  const toggle = (key: string) => {
    if (!(key in value)) return onChange(single ? { [key]: "" } : { ...value, [key]: "" });
    const rest = { ...value };
    delete rest[key];
    onChange(rest);
  };
  const asking = withLast4 ? banks.filter((b) => b.key in value && b.pideUltimos4) : [];

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {banks.map((bank) => {
          const on = bank.key in value;
          return (
            <Chip key={bank.key} on={on} onClick={() => toggle(bank.key)} className="pl-2.5">
              <BankLogo bank={bank} />
              {bank.nombre}
            </Chip>
          );
        })}
      </div>
      <AnimatePresence initial={false}>
        {asking.map((bank) => (
          <motion.label key={bank.key} initial={{ opacity: 0, filter: "blur(8px)", y: 8 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0, filter: "blur(8px)" }} transition={{ duration: 0.3 }} className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-(--field-fill) py-2 pr-2 pl-2 ring-1 ring-(--field-line)">
            <BankLogo bank={bank} size="lg" />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-medium">{bank.nombre}</span>
              <span className="text-ink-soft">Últimos 4 dígitos (opcional)</span>
            </span>
            <input inputMode="numeric" maxLength={4} placeholder="0000" value={value[bank.key]} onChange={(e) => onChange({ ...value, [bank.key]: e.target.value.replace(/\D/g, "") })} className="h-11 w-24 shrink-0 rounded-xl bg-paper text-center text-lg tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-indigo" />
          </motion.label>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Solo los que quedaron vacíos o completos; "12" a medias no sirve. */
export const toAccounts = (value: BankSelection) => Object.entries(value).map(([bankKey, last4]) => ({ bankKey, last4: last4.length === 4 ? last4 : null }));
export const hasPartialDigits = (value: BankSelection) => Object.values(value).some((v) => v.length > 0 && v.length < 4);
