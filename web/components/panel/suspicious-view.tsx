"use client";

import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal/modal";
import { CountUp, Money } from "@/components/ui/money";
import { EmptyState, LoadError, Skeleton } from "@/components/ui/states";
import { ATTEMPT_LOOK, LookBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatBogota, maskPhone } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import { useResolve, useSuspicious } from "@/lib/queries";
import type { SuspiciousAttempt } from "@/lib/types";
import { StatusGuide } from "./status-guide";

export function SuspiciousView() {
  const url = useUrlState();
  const tab = url.get("estado") === "resueltos" ? "RESOLVED,DISMISSED" : "OPEN";
  const { data, isError, refetch, isPlaceholderData } = useSuspicious(`status=${tab}`);
  if (isError && !data) return <LoadError onRetry={refetch} />;

  return (
    <div className="grid grid-cols-1 gap-3 pt-2">
      <dl data-tour="totales" className="grid grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-[1fr_1fr_1.6fr]">
        {data ? (
          <>
            <Total label="Intentos abiertos">
              <CountUp value={data.totals.count} />
            </Total>
            <Total label="Duplicados">
              <CountUp value={data.totals.byKind.DUPLICATE ?? 0} />
            </Total>
            <Total label="Plata en duda" className="col-span-2 md:col-span-1">
              <CountUp value={data.totals.amount} money />
            </Total>
          </>
        ) : (
          <>
            <Skeleton className="h-32 rounded-panel" />
            <Skeleton className="h-32 rounded-panel" />
            <Skeleton className="col-span-2 h-32 rounded-panel md:col-span-1" />
          </>
        )}
      </dl>
      <div data-tour="estados" className="flex flex-wrap items-center justify-between gap-2">
        <Tabs label="Estado" value={tab} onChange={(v) => url.set({ estado: v === "OPEN" ? null : "resueltos" })} options={[{ value: "OPEN", label: "Abiertos" }, { value: "RESOLVED,DISMISSED", label: "Resueltos" }]} />
        <StatusGuide of="suspicious" />
      </div>
      <div data-tour="lista">
      {!data ? (
        <div className="grid gap-2.5 xl:grid-cols-2">
          <Skeleton className="h-60 rounded-panel" />
          <Skeleton className="h-60 rounded-panel" />
        </div>
      ) : data.data.length ? (
        <ul className={cn("grid items-start gap-2.5 transition-opacity duration-300 xl:grid-cols-2", isPlaceholderData && "opacity-50")}>
          <AnimatePresence mode="popLayout" initial={false}>
            {data.data.map((attempt) => (
              <motion.li key={attempt.id} layout="position" initial={{ opacity: 0, filter: "blur(14px)", y: 14 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0, filter: "blur(14px)", scale: 0.96 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
                <Attempt attempt={attempt} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <div className="rounded-panel bg-card">
          <EmptyState icon={CheckmarkCircle02Icon} title={tab === "OPEN" ? "Nada raro por ahora" : "Nada resuelto todavía"}>
            {tab === "OPEN" ? "Si alguien manda un comprobante repetido o que el banco no reporta, aparece aquí." : "Los intentos que revises quedan guardados en esta pestaña."}
          </EmptyState>
        </div>
      )}
      </div>
    </div>
  );
}

const Total = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => (
  <div className={cn("flex min-h-32 flex-col justify-between rounded-panel bg-card p-4 sm:p-6", className)}>
    <dt className="font-medium">{label}</dt>
    <dd className="font-display text-4xl leading-none font-bold tracking-[-0.045em] sm:text-5xl">{children}</dd>
  </div>
);

function Attempt({ attempt: a }: { attempt: SuspiciousAttempt }) {
  const details = [a.payerName, a.bankLabel, a.reference ? `Ref. ${a.reference}` : null].filter(Boolean).join(", ");
  return (
    <article className="rounded-panel bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <LookBadge look={ATTEMPT_LOOK[a.kind]} />
          <h3 className="mt-4 font-display text-xl leading-snug font-semibold tracking-tight">{a.reason}</h3>
        </div>
        {a.receiptUrl && a.paymentId ? (
          <Link href={`/pagos?detalle=${a.paymentId}`} aria-label="Ver el pago de este comprobante" className="h-24 w-18 shrink-0 overflow-hidden rounded-2xl bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.receiptUrl} alt="Comprobante" loading="lazy" className="size-full object-cover" />
          </Link>
        ) : null}
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
        {a.amount === null ? null : <Money value={a.amount} className="text-lg font-semibold" />}
        <span className="text-ink-soft">{details}</span>
      </p>
      <p className="mt-1 text-sm text-ink-soft">
        {a.reportedByPhone ? `Lo mandó ${a.reportedByName ?? "alguien"} (${maskPhone(a.reportedByPhone)}) el ` : ""}
        {formatBogota(a.attemptedAt)}
      </p>
      {a.originalPayment ? (
        <Link href={`/pagos?detalle=${a.originalPayment.id}`} className="mt-4 flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-2.5 text-sm font-medium transition-colors hover:bg-sand">
          <span>
            Original: <Money value={a.originalPayment.amount} /> del {formatBogota(a.originalPayment.occurredAt)}
          </span>
        </Link>
      ) : null}
      {a.status === "OPEN" ? (
        <div className="mt-5 flex gap-2">
          <ResolveButton id={a.id} status="RESOLVED" label="Era legítimo" text="Lo quitamos de la lista. Si es un pago real, apruébalo también desde su detalle." />
          <ResolveButton id={a.id} status="DISMISSED" label="Descartar" text="Lo archivamos como un intento que no correspondía a una venta." />
        </div>
      ) : (
        <p className="mt-4 border-t border-line pt-4 text-sm text-ink-soft">
          {a.status === "RESOLVED" ? "Era legítimo" : "Descartado"}
          {a.resolvedAt ? `, ${formatBogota(a.resolvedAt)}` : ""}
          {a.resolutionNote ? <span className="mt-1 block text-ink">{a.resolutionNote}</span> : null}
        </p>
      )}
    </article>
  );
}

function ResolveButton({ id, status, label, text }: { id: string; status: "RESOLVED" | "DISMISSED"; label: string; text: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const resolve = useResolve();
  const submit = () => resolve.mutate({ id, status, note: note.trim() || undefined }, { onSuccess: () => { setOpen(false); toast(status === "RESOLVED" ? "Marcado como legítimo" : "Intento descartado"); } });
  return (
    <>
      <Button variant={status === "RESOLVED" ? "primary" : "soft"} onClick={() => setOpen(true)} className="flex-1 sm:flex-none">
        {label}
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={label} description={text} desktop="origin" size="slim" footer={<Button loading={resolve.isPending} onClick={submit} className="w-full">Guardar</Button>}>
        <label className="grid gap-2 pb-1">
          <span className="text-sm font-medium">Nota (opcional)</span>
          <textarea rows={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="El cliente lo mandó dos veces sin querer" className={cn(inputClass, "resize-none p-4")} />
        </label>
      </Modal>
    </>
  );
}
