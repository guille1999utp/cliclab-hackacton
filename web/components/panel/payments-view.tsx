"use client";

import { Calendar03Icon, MoneyReceive02Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { CountUp } from "@/components/ui/money";
import { Pager } from "@/components/ui/pager";
import { EmptyState, LoadError, Skeleton } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { bogotaDay } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import { countFilters, DATES, NO_FILTERS, presetOf, rangeOf, readFilters, STATUS, toQuery, toUrl, type DatePreset, type PaymentFilters } from "@/lib/payment-filters";
import { usePayments } from "@/lib/queries";
import type { PaymentFilter, PaymentPage } from "@/lib/types";
import { ActiveFilters, PaymentFiltersButton } from "./payment-filters";
import { PaymentDetailModal } from "./payment-detail";
import { listPanel, PaymentList, PaymentListSkeleton } from "./payment-list";
import { StatusGuide } from "./status-guide";
import { UploadReceipt } from "./upload-receipt";

const BAR: Record<PaymentFilter, string> = { VERIFIED: "bg-emerald-600", PENDING: "bg-amber-400", UNCONFIRMED: "bg-amber-600", NOT_FOUND: "bg-zinc-400" };

export function PaymentsView() {
  const url = useUrlState();
  const filters = readFilters(url.get);
  const q = url.get("q") ?? "";
  const page = Number(url.get("pagina")) || 1;

  const query = toQuery(filters, q, page, 12);
  const { data, isError, refetch, isPlaceholderData } = usePayments(query);
  const filter = (patch: Partial<PaymentFilters>) => url.set({ ...toUrl({ ...filters, ...patch }), pagina: null });
  const filtered = countFilters(filters) > 0 || Boolean(q);

  return (
    <div className="grid grid-cols-1 gap-3 pt-2 pb-16">
      <div data-tour="estados" className="hidden sm:block">
        <Tabs label="Estado" value={filters.status} onChange={(status) => filter({ status })} options={STATUS.map((s) => ({ ...s, count: s.value === "ALL" ? undefined : data?.totals.byStatus[s.value]?.count }))} />
      </div>
      <div data-tour="buscar" className="flex gap-2 sm:gap-3">
        <Search key={q} value={q} onChange={(v) => url.set({ q: v || null, pagina: null })} />
        <DateRange value={filters} onChange={filter} />
        <PaymentFiltersButton value={filters} q={q} onChange={filter} />
      </div>
      <ActiveFilters value={filters} onChange={filter} />

      <section className={listPanel}>
        {data ? <Summary totals={data.totals} stale={isPlaceholderData} /> : <Skeleton className="mx-4 mb-5 h-16 sm:m-6" />}
        <div data-tour="lista" className={cn("border-t border-line transition-opacity duration-300", isPlaceholderData && "opacity-50")}>
          {isError && !data ? (
            <LoadError onRetry={refetch} />
          ) : !data ? (
            <PaymentListSkeleton rows={8} />
          ) : data.data.length ? (
            <>
              <PaymentList key={isPlaceholderData ? "anterior" : query} payments={data.data} onOpen={(id) => url.set({ detalle: id }, true)} wide />
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={(p) => url.set({ pagina: p > 1 ? String(p) : null })} />
            </>
          ) : (
            <EmptyState icon={MoneyReceive02Icon} title={filtered ? "Nada con ese filtro" : "Todavía no hay pagos"} action={filtered ? <Button variant="soft" onClick={() => url.set({ ...toUrl(NO_FILTERS), q: null, pagina: null })}>Quitar filtros</Button> : null}>
              {filtered ? "Prueba con otras fechas, otro monto o menos palabras." : "Cuando tu cajero mande el primer comprobante al bot, aparece aquí."}
            </EmptyState>
          )}
        </div>
      </section>
      <PaymentDetailModal />
      <UploadReceipt onSeePayment={(id) => url.set({ detalle: id }, true)} />
    </div>
  );
}

function Summary({ totals, stale }: { totals: PaymentPage["totals"]; stale: boolean }) {
  const waiting = totals.count - totals.received;
  // Si el filtro solo deja pagos que no han entrado, se dice cuánto suman y que no entraron.
  const outside = !totals.received && waiting > 0;
  const amount = outside ? totals.byStatus.PENDING.amount + totals.byStatus.NOT_FOUND.amount : totals.amount;
  const parts = (Object.keys(BAR) as PaymentFilter[]).map((key) => ({ key, amount: totals.byStatus[key]?.amount ?? 0 })).filter((p) => p.amount > 0);
  return (
    <div data-tour="resumen" className={cn("px-4 pt-1 pb-5 transition-opacity duration-300 sm:px-6 sm:pt-5", stale && "opacity-50")}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p>
          <CountUp value={amount} money className="block font-display text-3xl leading-none font-bold tracking-[-0.04em]" />
          <span className="mt-1.5 block text-sm text-ink-soft tabular-nums">
            {outside ? `${waiting} ${waiting === 1 ? "pago que no ha entrado" : "pagos que no han entrado"}` : `${totals.received} ${totals.received === 1 ? "pago que sí entró" : "pagos que sí entraron"}`}
            {!outside && waiting ? `, ${waiting} sin sumar` : ""}
          </span>
        </p>
        <StatusGuide of="payments" />
      </div>
      {parts.length ? (
        <div aria-hidden className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
          {parts.map((p) => (
            <span key={p.key} className={cn("min-w-1.5 transition-[flex-grow] duration-700 ease-out-expo", BAR[p.key])} style={{ flexGrow: p.amount }} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Busca al dejar de escribir, no en cada tecla. */
function Search({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => {
    if (text.trim() === value) return;
    const id = setTimeout(() => onChange(text.trim()), 350);
    return () => clearTimeout(id);
  });
  return (
    // Sin la línea de los demás campos: sobre el papel basta el blanco.
    <label className="relative min-w-0 flex-1 [--field-line:transparent]">
      <span className="sr-only">Buscar por nombre, referencia o monto</span>
      <Icon icon={Search01Icon} className="pointer-events-none absolute inset-y-0 left-4 my-auto text-ink-soft" />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nombre, referencia o monto" className={cn(inputClass, "h-12 pr-4 pl-12")} />
    </label>
  );
}

/** Fechas a un toque en pantallas grandes. En el celular van dentro de los filtros. */
function DateRange({ value, onChange }: { value: PaymentFilters; onChange: (range: Pick<PaymentFilters, "from" | "to">) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ from: "", to: "" });
  const today = bogotaDay();

  function pick(preset: DatePreset) {
    if (preset !== "custom") return onChange(rangeOf(preset));
    const week = rangeOf("week");
    setDraft({ from: value.from ?? week.from!, to: value.to ?? today });
    setOpen(true);
  }

  return (
    <>
      <Tabs
        label="Fechas"
        className="hidden sm:block"
        value={presetOf(value)}
        onChange={pick}
        options={DATES}
      />
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Elegir fechas"
        desktop="origin"
        size="slim"
        footer={
          <Button disabled={!draft.from || !draft.to || draft.from > draft.to} onClick={() => { onChange(draft); setOpen(false); }} className="w-full">
            <Icon icon={Calendar03Icon} /> Ver esas fechas
          </Button>
        }
      >
        <div className="grid gap-4 pb-1 sm:grid-cols-2">
          <Field label="Desde" type="date" max={today} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          <Field label="Hasta" type="date" max={today} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} error={draft.from > draft.to ? "Va después de «Desde»." : null} />
        </div>
      </Modal>
    </>
  );
}
