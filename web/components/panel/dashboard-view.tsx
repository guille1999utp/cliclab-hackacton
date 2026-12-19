"use client";

import { ArrowUpRight01Icon, MoneyReceive02Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { CountUp } from "@/components/ui/money";
import { EmptyState, LoadError, Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { botUrl } from "@/lib/config";
import { bogotaDay, firstName, formatLongDay } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import { useDashboard, useMe } from "@/lib/queries";
import { ConnectionPills } from "./connection-pills";
import { HourChart } from "./hour-chart";
import { PaymentDetailModal } from "./payment-detail";
import { PaymentList, PaymentListSkeleton } from "./payment-list";

export function DashboardView() {
  const today = bogotaDay();
  const me = useMe();
  const { data, isError, refetch } = useDashboard(today);
  const url = useUrlState();
  if (isError && !data) return <LoadError onRetry={refetch} />;

  return (
    <div className="grid grid-cols-1 gap-4 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight">Hola, {firstName(me.data?.user.name ?? "")}</h2>
          <p className="text-ink-soft">
            {me.data?.business?.name}, {formatLongDay()}
          </p>
        </div>
        {data ? <ConnectionPills gmail={data.gmail} phones={data.phones} /> : <Skeleton className="h-11 w-72 rounded-2xl" />}
      </div>

      {data ? (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:grid-cols-[1.7fr_1fr_1fr_1fr]">
          <Kpi href="/pagos?estado=VERIFIED" label="Entró hoy" note={`${data.kpis.verified} ${data.kpis.verified === 1 ? "pago verificado" : "pagos verificados"}`} main>
            <CountUp value={data.totals.received} money />
          </Kpi>
          <Kpi href="/pagos?estado=PENDING" label="Esperando al banco" note="Comprobantes sin aviso todavía">
            <CountUp value={data.kpis.pending} />
          </Kpi>
          <Kpi href="/pagos?estado=UNCONFIRMED" label="Sin comprobante" note="El banco avisó; nadie mandó la foto">
            <CountUp value={data.kpis.unconfirmed} />
          </Kpi>
          <Kpi href="/sospechosos" label="Ojo con estos" note="Duplicados y no encontrados" danger={data.kpis.suspicious > 0}>
            <CountUp value={data.kpis.suspicious} />
          </Kpi>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:grid-cols-[1.7fr_1fr_1fr_1fr]">
          <Skeleton className="col-span-3 h-44 rounded-panel lg:col-span-1" />
          <Skeleton className="h-36 rounded-panel lg:h-44" />
          <Skeleton className="h-36 rounded-panel lg:h-44" />
          <Skeleton className="h-36 rounded-panel lg:h-44" />
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[1.15fr_1fr]">
        <section className="overflow-hidden rounded-panel bg-card">
          <div className="flex items-center justify-between px-4 pt-5 pb-3 sm:px-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">Lo último que entró</h2>
            <Link href="/pagos" className="group -mr-2 inline-flex h-11 items-center gap-1 px-2 text-sm font-medium">
              Ver todos <Icon icon={ArrowUpRight01Icon} className="size-4" />
            </Link>
          </div>
          {!data ? (
            <PaymentListSkeleton />
          ) : data.recent.length ? (
            <PaymentList payments={data.recent} onOpen={(id) => url.set({ detalle: id }, true)} />
          ) : (
            <EmptyState
              icon={MoneyReceive02Icon}
              title="Todavía no hay pagos"
              action={
                botUrl ? (
                  <ButtonLink href={botUrl} target="_blank" variant="lime">
                    <Icon icon={WhatsappIcon} /> Abrir WhatsApp
                  </ButtonLink>
                ) : null
              }
            >
              Cuando tu cajero mande el primer comprobante al bot, aparece aquí.
            </EmptyState>
          )}
        </section>
        <section className="rounded-panel bg-card p-4 sm:p-6">{data ? <HourChart data={data.byHour} /> : <Skeleton className="h-64" />}</section>
      </div>
      <PaymentDetailModal />
    </div>
  );
}

function Kpi({ href, label, note, children, main = false, danger = false }: { href: string; label: string; note: string; children: ReactNode; main?: boolean; danger?: boolean }) {
  return (
    <Link href={href} className={cn("group flex flex-col justify-between rounded-panel p-4 transition-[transform,box-shadow] duration-300 ease-out-expo hover:-translate-y-0.5 hover:shadow-float active:scale-[0.99] sm:p-6", main ? "col-span-3 min-h-44 bg-indigo text-paper lg:col-span-1" : "min-h-36 bg-card lg:min-h-44")}>
      <span className={cn("leading-tight font-medium", !main && "text-[0.8125rem] sm:text-base")}>{label}</span>
      <span>
        <span className={cn("block font-display leading-none font-bold tracking-[-0.045em]", main ? "text-[clamp(2.75rem,6vw,4rem)] text-lime" : "text-4xl sm:text-5xl", danger && "text-danger")}>{children}</span>
        <span className={cn("mt-2 block text-sm leading-snug", main ? "text-paper/85" : "hidden text-ink-soft sm:block")}>{note}</span>
      </span>
    </Link>
  );
}
