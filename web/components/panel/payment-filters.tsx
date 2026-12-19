"use client";

import { Cancel01Icon, FilterHorizontalIcon, MoneyReceive02Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { BankPicker } from "@/components/ui/bank-picker";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { paymentLook } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { bogotaDay, formatCop, formatDay } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import { countFilters, DATES, NO_FILTERS, presetOf, rangeOf, STATUS, toQuery, type PaymentFilters, type StatusTab } from "@/lib/payment-filters";
import { useBanks, usePayments } from "@/lib/queries";

interface Props {
  value: PaymentFilters;
  /** Lo que hay en el buscador: cuenta para saber cuántos pagos van a salir. */
  q: string;
  onChange: (value: PaymentFilters) => void;
}

const LOOK = {
  VERIFIED: paymentLook("VERIFIED", "WHATSAPP"),
  PENDING: paymentLook("PENDING", "WHATSAPP"),
  UNCONFIRMED: paymentLook("PENDING", "BANK"),
  NOT_FOUND: paymentLook("NOT_FOUND", "WHATSAPP"),
};

const AMOUNTS: { label: string; min: number | null; max: number | null }[] = [
  { label: "Hasta $50 mil", min: null, max: 50_000 },
  { label: "$50 a $200 mil", min: 50_000, max: 200_000 },
  { label: "Más de $200 mil", min: 200_000, max: null },
];

/** Todos los filtros juntos. En el celular ocupa la pantalla completa. */
export function PaymentFiltersButton({ value, q, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [customDates, setCustomDates] = useState(false);
  const active = countFilters(value);
  const patch = (next: Partial<PaymentFilters>) => setDraft((d) => ({ ...d, ...next }));

  const badDates = Boolean(draft.from && draft.to && draft.from > draft.to);
  const badAmounts = draft.min !== null && draft.max !== null && draft.min > draft.max;
  const valid = !badDates && !badAmounts;
  // Sin el estado: así una sola consulta dice cuántos hay de cada uno.
  const query = useDebounced(toQuery({ ...draft, status: "ALL" }, q, 1, 1), 250);
  const { data } = usePayments(query, open && valid);
  const countOf = (status: StatusTab) => (status === "ALL" ? data?.totals.count : data?.totals.byStatus[status].count);
  const found = countOf(draft.status);

  function show() {
    setDraft(value);
    setCustomDates(presetOf(value) === "custom");
    setOpen(true);
  }
  function apply(next: PaymentFilters) {
    onChange(next);
    setOpen(false);
  }

  return (
    <>
      <button type="button" data-tour="estados" aria-haspopup="dialog" aria-label={active ? `Filtros, ${active} puestos` : "Filtros"} onClick={show} className="group relative grid size-12 shrink-0 place-items-center rounded-field bg-card transition-transform active:scale-[0.96]">
        <Icon icon={FilterHorizontalIcon} />
        {active ? <span className="absolute -top-1.5 -right-1.5 grid size-5.5 place-items-center rounded-full bg-ink text-xs font-semibold text-white tabular-nums ring-2 ring-paper">{active}</span> : null}
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Filtros"
        desktop="origin"
        mobile="fullscreen"
        footer={
          <div className="flex gap-2.5">
            <Button size="lg" variant="soft" disabled={!countFilters(draft)} onClick={() => { setDraft(NO_FILTERS); setCustomDates(false); }} className="px-5">
              Limpiar
            </Button>
            <Button size="lg" disabled={!valid} onClick={() => apply(draft)} className="min-w-0 flex-1 px-4 tabular-nums">
              {!valid || found === undefined ? "Ver pagos" : found === 0 ? "Sin resultados" : found === 1 ? "Ver 1 pago" : `Ver ${found.toLocaleString("es-CO")} pagos`}
            </Button>
          </div>
        }
      >
        <div className="grid gap-8 pb-4">
          <Group title="Estado">
            <div className="grid grid-cols-2 gap-2">
              {STATUS.map((s) => (
                <StatusTile key={s.value} status={s.value} label={s.label} count={countOf(s.value)} on={draft.status === s.value} onClick={() => patch({ status: s.value })} />
              ))}
            </div>
          </Group>

          <Group title="Fechas">
            <div className="flex flex-wrap gap-2">
              {DATES.map((d) => (
                <Chip
                  key={d.value}
                  on={customDates ? d.value === "custom" : presetOf(draft) === d.value}
                  onClick={() => {
                    setCustomDates(d.value === "custom");
                    if (d.value !== "custom") patch(rangeOf(d.value));
                    else if (!draft.from && !draft.to) patch(rangeOf("week"));
                  }}
                >
                  {d.label}
                </Chip>
              ))}
            </div>
            <AnimatePresence initial={false}>
              {customDates ? (
                <motion.div initial={{ opacity: 0, filter: "blur(8px)", y: 8 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0, filter: "blur(8px)" }} transition={{ duration: 0.3 }} className="grid grid-cols-1 gap-x-2.5 gap-y-1 pt-2 min-[22.5rem]:grid-cols-2">
                  <Field label="Desde" type="date" max={bogotaDay()} value={draft.from ?? ""} onChange={(e) => patch({ from: e.target.value || null })} className="min-w-0" />
                  <Field label="Hasta" type="date" max={bogotaDay()} value={draft.to ?? ""} onChange={(e) => patch({ to: e.target.value || null })} error={badDates ? "Va después de «Desde»." : null} className="min-w-0" />
                </motion.div>
              ) : null}
            </AnimatePresence>
          </Group>

          <Group title="Monto">
            <div className="grid grid-cols-2 gap-x-2.5">
              <AmountField label="Mínimo" placeholder="0" value={draft.min} onChange={(min) => patch({ min })} />
              <AmountField label="Máximo" placeholder="Sin tope" value={draft.max} onChange={(max) => patch({ max })} error={badAmounts ? "Es menor que el mínimo." : null} />
            </div>
            <div className="flex flex-wrap gap-2">
              {AMOUNTS.map((a) => {
                const on = draft.min === a.min && draft.max === a.max;
                return (
                  <Chip key={a.label} on={on} onClick={() => patch(on ? { min: null, max: null } : { min: a.min, max: a.max })}>
                    {a.label}
                  </Chip>
                );
              })}
            </div>
          </Group>

          <Group title="Banco">
            <BankPicker withLast4={false} value={Object.fromEntries(draft.banks.map((key) => [key, ""]))} onChange={(next) => patch({ banks: Object.keys(next) })} />
          </Group>
        </div>
      </Modal>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-3">
      <h3 className="font-display text-lg font-semibold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

function StatusTile({ status, label, count, on, onClick }: { status: StatusTab; label: string; count: number | undefined; on: boolean; onClick: () => void }) {
  const look = status === "ALL" ? { icon: MoneyReceive02Icon, badge: "bg-indigo text-white" } : LOOK[status];
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("group flex min-h-24 flex-col justify-between gap-3 rounded-2xl p-3.5 text-left transition-[background-color,color,transform] duration-200 active:scale-[0.98]", status === "ALL" && "col-span-2 min-h-0 flex-row items-center", on ? "bg-ink text-white" : "bg-(--field-fill)")}>
      <span className={cn("flex items-center justify-between", status === "ALL" ? "order-2 gap-3" : "w-full")}>
        <span className={cn("grid size-9 place-items-center rounded-full", look.badge, status === "ALL" && "order-2")}>
          <Icon icon={look.icon} className="size-5" strokeWidth={2} />
        </span>
        <span className={cn("text-lg font-semibold tabular-nums transition-opacity", count === undefined && "opacity-0")}>{count ?? 0}</span>
      </span>
      <span className="text-[0.95rem] leading-snug font-medium">{label}</span>
    </button>
  );
}

function AmountField({ value, onChange, ...rest }: { label: string; placeholder: string; value: number | null; onChange: (value: number | null) => void; error?: string | null }) {
  return (
    <Field
      prefix="$"
      inputMode="numeric"
      autoComplete="off"
      value={value === null ? "" : value.toLocaleString("es-CO")}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 12);
        onChange(digits ? Number(digits) : null);
      }}
      className="min-w-0 [&_input]:pl-9"
      {...rest}
    />
  );
}

/** Lo que está puesto, a la vista y fácil de quitar. Estado y fechas solo en el celular: en grande ya se ven arriba. */
export function ActiveFilters({ value, onChange }: Omit<Props, "q">) {
  const { data: banks } = useBanks();
  const { status, from, to, min, max } = value;
  const dates = presetOf(value);
  const days = from && to ? (from === to ? formatDay(from) : `${formatDay(from)} a ${formatDay(to)}`) : from ? `Desde ${formatDay(from)}` : to ? `Hasta ${formatDay(to)}` : "";
  const items = [
    ...(status === "ALL" ? [] : [{ key: "estado", label: STATUS.find((s) => s.value === status)!.label, phone: true, without: { status: "ALL" as const } }]),
    ...(dates === "all" ? [] : [{ key: "fechas", label: dates === "custom" ? days : DATES.find((d) => d.value === dates)!.label, phone: true, without: { from: null, to: null } }]),
    ...(min === null && max === null ? [] : [{ key: "monto", label: min !== null && max !== null ? `${formatCop(min)} a ${formatCop(max)}` : min !== null ? `Desde ${formatCop(min)}` : `Hasta ${formatCop(max!)}`, phone: false, without: { min: null, max: null } }]),
    ...value.banks.map((key) => ({ key, label: banks?.find((b) => b.key === key)?.nombre ?? "Banco", phone: false, without: { banks: value.banks.filter((k) => k !== key) } })),
  ];
  if (!items.length) return null;
  return (
    <ul aria-label="Filtros puestos" className={cn("flex flex-wrap gap-2", items.every((i) => i.phone) && "sm:hidden")}>
      {items.map((item) => (
        <li key={item.key} className={cn(item.phone && "sm:hidden")}>
          <button type="button" aria-label={`Quitar ${item.label}`} onClick={() => onChange({ ...value, ...item.without })} className="group inline-flex min-h-10 animate-rise items-center gap-2 rounded-xl bg-ink/6 py-1.5 pr-3 pl-3.5 text-sm font-medium transition-colors hover:bg-ink/10">
            {item.label}
            <Icon icon={Cancel01Icon} className="size-4 text-ink-soft" />
          </button>
        </li>
      ))}
    </ul>
  );
}
