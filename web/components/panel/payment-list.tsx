"use client";

import { Image02Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { BankLogo, useFindBank } from "@/components/ui/bank-logo";
import { Icon } from "@/components/ui/icon";
import { Money } from "@/components/ui/money";
import { Skeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { bogotaDay, formatBogota, formatTime } from "@/lib/format";
import type { Payment } from "@/lib/types";

const bogotaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" });
const when = (iso: string) => (bogotaDate.format(new Date(iso)) === bogotaDay() ? formatTime(iso) : formatBogota(iso));

/** Marco de una lista: tarjeta blanca, y en el celular de borde a borde y solo con líneas. */
export const listPanel = "max-sm:-mx-4 sm:overflow-hidden sm:rounded-panel sm:bg-card";

/**
 * Filas de pagos. En el celular, dos líneas; en escritorio, columnas. La fila
 * que llega mientras miras entra enfocándose y con un destello lima: es el
 * momento en que el dueño se entera.
 */
export function PaymentList({ payments, onOpen, wide = false }: { payments: Payment[]; onOpen: (id: string) => void; wide?: boolean }) {
  const [seen] = useState(() => new Set(payments.map((p) => p.id)));
  const findBank = useFindBank();
  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {payments.map((p) => {
          const fresh = !seen.has(p.id);
          return (
            <motion.li key={p.id} layout="position" initial={{ opacity: 0, filter: "blur(12px)", y: -14 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
              <button type="button" onClick={() => onOpen(p.id)} className={cn("grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3.5 text-left transition-colors hover:bg-ink/4 sm:px-6", wide && "lg:grid-cols-[7.5rem_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_7.5rem_11rem_1.25rem]", fresh && "animate-flash")}>
                <span className={cn("hidden text-sm text-ink-soft tabular-nums", wide && "lg:block")}>{when(p.occurredAt)}</span>
                <span className="min-w-0">
                  <span className={cn("block truncate font-medium", !p.payerName && "font-normal text-ink-soft")}>{p.payerName ?? "Sin nombre"}</span>
                  <span className={cn("mt-0.5 flex items-center gap-1.5 truncate text-sm text-ink-soft", wide && "lg:hidden")}>
                    <span className="shrink-0 tabular-nums">{when(p.occurredAt)}</span>
                    {p.bankLabel ? (
                      <>
                        {p.bankLabel === "Efectivo" ? null : <BankLogo bank={findBank(p.bankLabel)} size="sm" />}
                        <span className="truncate">{p.bankLabel}</span>
                      </>
                    ) : null}
                  </span>
                </span>
                <span className={cn("hidden min-w-0 items-center gap-2 text-sm", wide && "lg:flex")}>
                  {p.bankLabel && p.bankLabel !== "Efectivo" ? <BankLogo bank={findBank(p.bankLabel)} /> : null}
                  <span className="truncate">{p.bankLabel ?? "Sin banco"}</span>
                </span>
                <span className={cn("hidden truncate text-sm text-ink-soft", wide && "lg:block")}>{p.reportedByName ?? (p.origin === "BANK" ? "Solo el banco" : "Sin nombre")}</span>
                <span className={cn("flex flex-col items-end gap-1.5", wide && "lg:contents")}>
                  <Money value={p.amount} className={cn("font-semibold", wide && "lg:justify-self-end")} />
                  <StatusBadge status={p.status} origin={p.origin} className="lg:justify-self-start" />
                </span>
                <span className={cn("hidden text-ink-soft", wide && "lg:block")}>{p.receiptUrl ? <Icon icon={Image02Icon} /> : null}</span>
              </button>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

export const PaymentListSkeleton = ({ rows = 6 }: { rows?: number }) => (
  <div className="divide-y divide-line">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center justify-between px-4 py-3.5 sm:px-6">
        <div className="grid gap-2">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="grid justify-items-end gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-7 w-28 rounded-full" />
        </div>
      </div>
    ))}
  </div>
);
