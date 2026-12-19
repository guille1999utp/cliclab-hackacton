"use client";

import { Tick02Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useBanks } from "@/lib/queries";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";
import { Skeleton } from "./states";

/** Punto con el color del banco. Va siempre al lado del nombre, nunca solo. */
export const BankDot = ({ color }: { color?: string }) => <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-ink/25 ring-1 ring-ink/10" style={color ? { backgroundColor: color } : undefined} />;

/** Colores de los bancos por nombre y por clave. */
export function useBankColor() {
  const { data } = useBanks();
  return (nameOrKey: string | null) => data?.find((b) => b.nombre === nameOrKey || b.key === nameOrKey)?.color;
}

/** Bancos elegidos → últimos 4 dígitos (vacío si no los puso). */
export type BankSelection = Record<string, string>;

export function BankPicker({ value, onChange, single = false, withLast4 = true }: { value: BankSelection; onChange: (value: BankSelection) => void; single?: boolean; withLast4?: boolean }) {
  const { data, isPending } = useBanks();
  if (isPending) {
    return (
      <div className="flex flex-wrap gap-2">
        {[96, 120, 132, 104, 148, 112].map((width, i) => (
          <div key={i} style={{ width }}><Skeleton className="h-11 rounded-2xl" /></div>
        ))}
      </div>
    );
  }
  const banks = [...(data ?? [])].sort((a, b) => a.prioridad - b.prioridad);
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
            <button key={bank.key} type="button" aria-pressed={on} onClick={() => toggle(bank.key)} className={cn("inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-[0.95rem] transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.96]", on ? "bg-ink text-paper" : "bg-card ring-1 ring-line hover:ring-ink/40")}>
              {on ? <Icon icon={Tick02Icon} draw className="size-4 text-lime" strokeWidth={2.6} /> : <BankDot color={bank.color} />}
              {bank.nombre}
            </button>
          );
        })}
      </div>
      <AnimatePresence initial={false}>
        {asking.map((bank) => (
          <motion.label key={bank.key} initial={{ opacity: 0, filter: "blur(8px)", y: 8 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0, filter: "blur(8px)" }} transition={{ duration: 0.3 }} className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-card py-2 pr-2 pl-4 ring-1 ring-line">
            <span className="min-w-0 text-sm">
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
