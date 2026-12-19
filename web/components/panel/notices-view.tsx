"use client";

import { Mail01Icon, MailReceive01Icon, Message01Icon, Notification03Icon, RefreshIcon, TestTube01Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { BankLogo, useFindBank } from "@/components/ui/bank-logo";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Money } from "@/components/ui/money";
import { Pager } from "@/components/ui/pager";
import { EmptyState, LoadError } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatBogota } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import { useGmailSync, useMe, useNotices } from "@/lib/queries";
import type { BankNotice, NoticeChannel, NoticeKind } from "@/lib/types";
import { listPanel, PaymentListSkeleton } from "./payment-list";

const CHANNEL: Record<NoticeChannel, { icon: IconSvgElement; label: string }> = {
  EMAIL: { icon: Mail01Icon, label: "Llegó por correo" },
  SMS: { icon: Message01Icon, label: "Llegó por SMS" },
  PUSH: { icon: Notification03Icon, label: "Llegó por notificación" },
  SIMULATED: { icon: TestTube01Icon, label: "Simulado en el laboratorio" },
};

const DISCARDED: Record<NoticeKind, string> = {
  INCOME_RECEIVED: "Repetido por otro canal",
  STATEMENT_OR_BILL: "Extracto o cobro",
  OUTGOING: "Plata que salió",
  SECURITY_OR_CODE: "Código de seguridad",
  MARKETING: "Publicidad",
  OTHER: "No es un pago",
};

export function NoticesView() {
  const url = useUrlState();
  const tab = url.get("ver") === "descartados" ? "ignored" : "income";
  const page = Number(url.get("pagina")) || 1;
  const { data, isError, refetch, isPlaceholderData } = useNotices(`income=${tab === "income"}&page=${page}`);
  const me = useMe();
  const sync = useGmailSync();

  return (
    <div className="grid grid-cols-1 gap-4 pt-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div data-tour="filtro">
          <Tabs label="Avisos" value={tab} onChange={(v) => url.set({ ver: v === "income" ? null : "descartados", pagina: null })} options={[{ value: "income", label: "Pagos recibidos" }, { value: "ignored", label: "Descartados" }]} />
        </div>
        {me.data?.gmail.connected ? (
          <Button loading={sync.isPending} onClick={() => sync.mutate(undefined, { onSuccess: () => toast("Listo, revisamos tu correo") })}>
            <Icon icon={RefreshIcon} /> Revisar ahora
          </Button>
        ) : null}
      </div>
      <section data-tour="lista" className={cn(listPanel, "transition-opacity duration-300", isPlaceholderData && "opacity-50")}>
        {isError && !data ? (
          <LoadError onRetry={refetch} />
        ) : !data ? (
          <PaymentListSkeleton />
        ) : data.data.length ? (
          <>
            <ul className="divide-y divide-line">
              {data.data.map((notice) => (
                <Notice key={notice.id} notice={notice} />
              ))}
            </ul>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={(p) => url.set({ pagina: p > 1 ? String(p) : null })} />
          </>
        ) : (
          <EmptyState icon={MailReceive01Icon} title={tab === "income" ? "Ningún aviso todavía" : "Nada descartado"}>
            {tab === "income" ? "Haz una transferencia pequeña a tu cuenta y vuelve en un minuto." : "Aquí quedan los extractos, códigos y promociones que no son pagos."}
          </EmptyState>
        )}
      </section>
    </div>
  );
}

function Notice({ notice: n }: { notice: BankNotice }) {
  const findBank = useFindBank();
  const channel = CHANNEL[n.channel];
  const ignored = n.status === "IGNORED";
  // Un aviso sin comprobante también tiene pago (lo creó él): lo que dice si cruzó es el estado.
  const matched = n.paymentStatus === "VERIFIED";
  return (
    <li className="group flex gap-4 px-4 py-4 sm:px-6">
      <span title={channel.label} className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-2xl bg-paper">
        <Icon icon={channel.icon} />
        <span className="sr-only">{channel.label}</span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="flex min-w-0 items-center gap-2 font-medium">
            <BankLogo bank={findBank(n.bankKey)} size="sm" />
            <span className="truncate">{ignored ? DISCARDED[n.kind] : (n.payerName ?? "Sin nombre")}</span>
          </p>
          {n.amount === null ? null : <Money value={n.amount} className={cn("font-semibold", ignored && "font-normal text-ink-soft")} />}
        </div>
        <p className="mt-0.5 text-sm text-ink-soft">
          {n.bankLabel ?? "Banco sin identificar"}, {n.occurredAt ? `pago del ${formatBogota(n.occurredAt)}, aviso del ` : "aviso del "}
          {formatBogota(n.receivedAt)}
        </p>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">{n.excerpt}</p>
        {ignored || !n.paymentId ? null : (
          <Link href={`/pagos?detalle=${n.paymentId}`} className={cn("mt-2 inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors", matched ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-200" : "bg-amber-100 text-amber-900 hover:bg-amber-200")}>
            {matched ? "Cruzado con un pago" : "Sin comprobante todavía"}
          </Link>
        )}
      </div>
    </li>
  );
}
