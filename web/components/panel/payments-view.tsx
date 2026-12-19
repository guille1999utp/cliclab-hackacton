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
import { usePayments } from "@/lib/queries";
import type { PaymentFilter, PaymentPage } from "@/lib/types";
import { PaymentDetailModal } from "./payment-detail";
import { listPanel, PaymentList, PaymentListSkeleton } from "./payment-list";
import { StatusGuide } from "./status-guide";
import { UploadReceipt } from "./upload-receipt";

type StatusTab = "ALL" | PaymentFilter;
const STATUS: { value: StatusTab; label: string }[] = [
  { value: "ALL", label: "Todos" },
  { value: "VERIFIED", label: "Verificados" },
  { value: "PENDING", label: "Esperando al banco" },
  { value: "UNCONFIRMED", label: "Sin comprobante" },
  { value: "NOT_FOUND", label: "No encontrados" },
];
const BAR: Record<PaymentFilter, string> = { VERIFIED: "bg-emerald-600", PENDING: "bg-amber-400", UNCONFIRMED: "bg-amber-600", NOT_FOUND: "bg-zinc-400" };

export function PaymentsView() {
  const url = useUrlState();
  const status = (url.get("estado") as StatusTab | null) ?? "ALL";
  const from = url.get("desde");
  const to = url.get("hasta");
  const q = url.get("q") ?? "";
  const page = Number(url.get("pagina")) || 1;

  const query = new URLSearchParams({ page: String(page), pageSize: "12" });
  if (status !== "ALL") query.set("status", status);
  if (q) query.set("q", q);
  if (from) query.set("from", from);
  if (to) query.set("to", to);

  const { data, isError, refetch, isPlaceholderData } = usePayments(query.toString());
  const filter = (patch: Record<string, string | null>) => url.set({ ...patch, pagina: null });
  const filtered = status !== "ALL" || Boolean(q || from || to);

  return (
    <div className="grid grid-cols-1 gap-3 pt-2 pb-16">
      <div data-tour="estados">
        <Tabs label="Estado" value={status} onChange={(v) => filter({ estado: v === "ALL" ? null : v })} options={STATUS.map((s) => ({ ...s, count: s.value === "ALL" ? undefined : data?.totals.byStatus[s.value]?.count }))} />
      </div>
      <div data-tour="buscar" className="flex flex-col gap-3 sm:flex-row">
        <Search key={q} value={q} onChange={(v) => filter({ q: v || null })} />
        <DateRange from={from} to={to} onChange={(desde, hasta) => filter({ desde, hasta })} />
      </div>

      <section className={listPanel}>
        {data ? <Summary totals={data.totals} /> : <Skeleton className="mx-4 mb-5 h-16 sm:m-6" />}
        <div data-tour="lista" className={cn("border-t border-line transition-opacity duration-300", isPlaceholderData && "opacity-50")}>
          {isError && !data ? (
            <LoadError onRetry={refetch} />
          ) : !data ? (
            <PaymentListSkeleton rows={8} />
          ) : data.data.length ? (
            <>
              <PaymentList key={isPlaceholderData ? "anterior" : query.toString()} payments={data.data} onOpen={(id) => url.set({ detalle: id }, true)} wide />
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={(p) => url.set({ pagina: p > 1 ? String(p) : null })} />
            </>
          ) : (
            <EmptyState icon={MoneyReceive02Icon} title={filtered ? "Nada con ese filtro" : "Todavía no hay pagos"} action={filtered ? <Button variant="soft" onClick={() => filter({ estado: null, q: null, desde: null, hasta: null })}>Quitar filtros</Button> : null}>
              {filtered ? "Prueba con otro estado, otras fechas o menos palabras." : "Cuando tu cajero mande el primer comprobante al bot, aparece aquí."}
            </EmptyState>
          )}
        </div>
      </section>
      <PaymentDetailModal />
      <UploadReceipt onSeePayment={(id) => url.set({ detalle: id }, true)} />
    </div>
  );
}

function Summary({ totals }: { totals: PaymentPage["totals"] }) {
  const parts = (Object.keys(BAR) as PaymentFilter[]).map((key) => ({ key, amount: totals.byStatus[key]?.amount ?? 0 })).filter((p) => p.amount > 0);
  return (
    <div data-tour="resumen" className="px-4 pt-1 pb-5 sm:px-6 sm:pt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p>
          <CountUp value={totals.amount} money className="block font-display text-3xl leading-none font-bold tracking-[-0.04em]" />
          <span className="mt-1.5 block text-sm text-ink-soft tabular-nums">
            {totals.count} {totals.count === 1 ? "pago" : "pagos"}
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
    <label className="relative flex-1">
      <span className="sr-only">Buscar por nombre, referencia o monto</span>
      <Icon icon={Search01Icon} className="pointer-events-none absolute inset-y-0 left-4 my-auto text-ink-soft" />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nombre, referencia o monto" className={cn(inputClass, "h-12 pr-4 pl-12")} />
    </label>
  );
}

function DateRange({ from, to, onChange }: { from: string | null; to: string | null; onChange: (from: string | null, to: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ from: "", to: "" });
  const today = bogotaDay();
  const yesterday = bogotaDay(-1);
  const week = bogotaDay(-6);
  const value = !from && !to ? "all" : from === today && to === today ? "today" : from === yesterday && to === yesterday ? "yesterday" : from === week && to === today ? "week" : "custom";

  function pick(v: typeof value) {
    if (v === "all") return onChange(null, null);
    if (v === "today") return onChange(today, today);
    if (v === "yesterday") return onChange(yesterday, yesterday);
    if (v === "week") return onChange(week, today);
    setDraft({ from: from ?? week, to: to ?? today });
    setOpen(true);
  }

  return (
    <>
      <Tabs
        label="Fechas"
        value={value}
        onChange={pick}
        options={[
          { value: "all", label: "Siempre" },
          { value: "today", label: "Hoy" },
          { value: "yesterday", label: "Ayer" },
          { value: "week", label: "7 días" },
          { value: "custom", label: "Elegir" },
        ]}
      />
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Elegir fechas"
        desktop="origin"
        size="slim"
        footer={
          <Button disabled={!draft.from || !draft.to || draft.from > draft.to} onClick={() => { onChange(draft.from, draft.to); setOpen(false); }} className="w-full">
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
