"use client";

import { ArrowUpRight01Icon, MoneyReceive02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { OpenBot } from "@/components/ui/open-bot";
import { EmptyState, LoadError, Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { bogotaDay, formatLongDay } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import { useDashboard, useInsights, useMe } from "@/lib/queries";
import { ConnectionPills } from "./connection-pills";
import { BanksCard, DaysCard, HeatCard, HoursCard, PayersCard, ReceiptsCard, ReviewCard, TodayCard } from "./dashboard-cards";
import { PaymentDetailModal } from "./payment-detail";
import { listPanel, PaymentList, PaymentListSkeleton } from "./payment-list";

/** En el celular va primero lo de hoy; en pantallas grandes, lo de hoy queda en la columna de la derecha. */
const GRID = "grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(17rem,0.72fr)] xl:grid-rows-[auto_auto_auto]";
const SIDE = "flex flex-col gap-2.5 max-xl:contents xl:col-start-3 xl:row-span-3 xl:row-start-1";
const RECENT = 6;

export function DashboardView() {
  const today = bogotaDay();
  const me = useMe();
  const { data, isError, refetch } = useDashboard(today);
  const insights = useInsights();
  const url = useUrlState();
  if ((isError && !data) || (insights.isError && !insights.data)) return <LoadError onRetry={() => void Promise.all([refetch(), insights.refetch()])} />;
  const more = insights.data;

  return (
    <div className="grid grid-cols-1 gap-2.5 pt-2">
      <div className="flex flex-wrap gap-3 pb-1.5">
        {/* En pantallas grandes va en el encabezado, debajo del saludo. */}
        <p className="w-full text-ink-soft sm:hidden">
          {me.data?.business?.name}, {formatLongDay()}
        </p>
        {data ? <div data-tour="conexiones"><ConnectionPills gmail={data.gmail} phones={data.phones} /></div> : <Skeleton className="h-11 w-72 rounded-2xl" />}
      </div>

      {data && more ? (
        <div className={GRID}>
          <div className={SIDE}>
            <div className="order-1 md:row-span-2 xl:flex-[1.5]"><TodayCard data={data} insights={more} href={`/pagos?desde=${today}&hasta=${today}`} /></div>
            <div className="order-7 md:col-span-2 xl:flex-1"><HoursCard byHour={data.byHour} /></div>
          </div>
          <div className="order-2 grid grid-cols-1"><ReviewCard kpis={data.kpis} /></div>
          <div className="order-3 grid grid-cols-1"><ReceiptsCard receipts={more.receipts} /></div>
          <div className="order-4 grid grid-cols-1"><BanksCard banks={more.banks} week={more.week} /></div>
          <div className="order-5 grid grid-cols-1"><PayersCard payers={more.payers} week={more.week} /></div>
          <div className="order-6 grid grid-cols-1 md:col-span-2"><DaysCard insights={more} /></div>
        </div>
      ) : (
        <div className={GRID}>
          <div className={SIDE}>
            <Skeleton className="order-1 min-h-100 rounded-panel md:row-span-2 xl:flex-[1.5]" />
            <Skeleton className="order-7 min-h-72 rounded-panel md:col-span-2 xl:flex-1" />
          </div>
          <Skeleton className="order-2 h-59 rounded-panel" />
          <Skeleton className="order-3 h-59 rounded-panel" />
          <Skeleton className="order-4 h-80 rounded-panel" />
          <Skeleton className="order-5 h-80 rounded-panel" />
          <Skeleton className="order-6 h-105 rounded-panel md:col-span-2" />
        </div>
      )}

      <div className="grid gap-2.5 xl:grid-cols-[1.35fr_1fr]">
        <section data-tour="lista" className={cn("min-w-0", listPanel)}>
          <div className="flex items-center justify-between px-4 pt-4 pb-2 sm:px-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">Últimos pagos</h2>
            <Link href="/pagos" className="group -mr-2 inline-flex h-11 items-center gap-1 px-2 text-sm font-medium">
              Ver todos <Icon icon={ArrowUpRight01Icon} className="size-4" />
            </Link>
          </div>
          {!data ? (
            <PaymentListSkeleton />
          ) : data.recent.length ? (
            <PaymentList payments={data.recent.slice(0, RECENT)} onOpen={(id) => url.set({ detalle: id }, true)} />
          ) : (
            <EmptyState
              icon={MoneyReceive02Icon}
              title="Todavía no hay pagos hoy"
              action={<OpenBot className={buttonClass("lime")} />}
            >
              Cuando tu cajero mande un comprobante al bot, aparece aquí.
            </EmptyState>
          )}
        </section>
        {more ? <HeatCard heat={more.heat} /> : <Skeleton className="h-100 rounded-panel" />}
      </div>
      <PaymentDetailModal />
    </div>
  );
}
