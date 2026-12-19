"use client";

import { ArrowDownRight01Icon, ArrowRight01Icon, ArrowUpRight01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { PaymentList } from "@/components/panel/payment-list";
import { BankLogo, useFindBank } from "@/components/ui/bank-logo";
import { Icon } from "@/components/ui/icon";
import { Money } from "@/components/ui/money";
import { ATTEMPT_LOOK, LookBadge, paymentLook } from "@/components/ui/status-badge";
import type { AttemptsOutput, BusinessOutput, ChartOutput, NoticesOutput, PaymentsOutput, SheetOutput, SummaryOutput, ToolPart } from "@/lib/assistant";
import { cn } from "@/lib/cn";
import { formatBogota, formatCop, maskPhone } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import type { Payment, SuspiciousAttempt } from "@/lib/types";
import { ArtifactCard } from "./artifact-card";
import { ChartCard } from "./chart-card";
import { SheetCard } from "./sheet-card";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const range = (desde: string | null, hasta: string | null) => new URLSearchParams({ ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) }).toString();

/** Las que se ven como tarjeta. Las demás solo dejan escrito el paso. */
export const hasCard = (name: string) => ["resumen", "grafica", "hoja", "buscar_pagos", "sospechosos", "avisos_del_banco", "ver_pago", "mi_negocio"].includes(name);

export function Artifact({ part }: { part: ToolPart }) {
  const out = part.output as never;
  switch (part.toolName) {
    case "resumen":
      return <SummaryCard data={out} />;
    case "grafica":
      return <ChartCard chart={out as ChartOutput} />;
    case "hoja":
      return <SheetCard sheet={out as SheetOutput} />;
    case "buscar_pagos":
      return <PaymentsCard data={out} />;
    case "ver_pago":
      return <Payments payments={[(out as { pago: Payment }).pago]} />;
    case "sospechosos":
      return <AttemptsCard data={out} />;
    case "avisos_del_banco":
      return <NoticesCard data={out} />;
    case "mi_negocio":
      return <BusinessCard data={out} />;
    default:
      return <Done output={out} />;
  }
}

/** Lo que dejó una acción confirmada. */
function Done({ output }: { output: { pagos?: Payment[]; intentos?: SuspiciousAttempt[]; texto?: string } }) {
  if (output.pagos?.length) return <Payments payments={output.pagos} />;
  if (output.intentos?.length) return <ArtifactCard flush><Attempts attempts={output.intentos} /></ArtifactCard>;
  return output.texto ? (
    <p className="flex items-start gap-2.5 rounded-3xl bg-card px-4 py-3.5 sm:px-5">
      <Icon icon={CheckmarkCircle02Icon} draw className="mt-0.5 size-5 shrink-0 text-emerald-700" /> {output.texto}
    </p>
  ) : null;
}

export function Payments({ payments }: { payments: Payment[] }) {
  const url = useUrlState();
  return (
    <ArtifactCard flush>
      <PaymentList payments={payments} onOpen={(id) => url.set({ detalle: id }, true)} />
    </ArtifactCard>
  );
}

const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="group flex h-12 items-center justify-center gap-1.5 border-t border-line text-sm font-medium transition-colors hover:bg-ink/4">
    {children} <Icon icon={ArrowRight01Icon} className="size-4 transition-transform group-hover:translate-x-0.5" />
  </Link>
);

function PaymentsCard({ data }: { data: PaymentsOutput }) {
  const url = useUrlState();
  if (!data.pagos.length) return null;
  return (
    <ArtifactCard flush title={count(data.total, "pago", "pagos")} note={`${data.entro === data.plata ? formatCop(data.plata) : data.entro ? `Entraron ${formatCop(data.entro)}` : `${formatCop(data.plata)} que no han entrado`}, ${data.periodo}`}>
      <div className="border-t border-line">
        <PaymentList payments={data.pagos} onOpen={(id) => url.set({ detalle: id }, true)} />
      </div>
      {data.total > data.pagos.length ? <More href={`/pagos?${range(data.desde, data.hasta)}`}>Ver en Pagos</More> : null}
    </ArtifactCard>
  );
}

function AttemptsCard({ data }: { data: AttemptsOutput }) {
  if (!data.intentos.length) return null;
  return (
    <ArtifactCard flush title={count(data.total, "sospechoso", "sospechosos")} note={`${formatCop(data.plata)} que no se cuentan`}>
      <div className="border-t border-line"><Attempts attempts={data.intentos} /></div>
      <More href="/sospechosos">Ver sospechosos</More>
    </ArtifactCard>
  );
}

function Attempts({ attempts }: { attempts: SuspiciousAttempt[] }) {
  return (
    <ul className="divide-y divide-line">
      {attempts.map((a) => (
        <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1.5 px-4 py-3.5 sm:px-5">
          <span className="min-w-0">
            <span className={cn("block truncate font-medium", !a.payerName && "font-normal text-ink-soft")}>{a.payerName ?? "Sin nombre"}</span>
            <span className="mt-0.5 block truncate text-sm text-ink-soft">{formatBogota(a.attemptedAt)}</span>
          </span>
          <span className="flex flex-col items-end gap-1.5">
            {a.amount === null ? <span className="text-sm text-ink-soft">Sin monto</span> : <Money value={a.amount} className="font-semibold" />}
            <LookBadge look={ATTEMPT_LOOK[a.kind]} />
          </span>
          {a.status !== "OPEN" ? <span className="col-span-2 text-sm text-ink-soft">{a.status === "RESOLVED" ? "Marcado como legítimo" : "Descartado"}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function NoticesCard({ data }: { data: NoticesOutput }) {
  const findBank = useFindBank();
  const url = useUrlState();
  if (!data.avisos.length) return null;
  return (
    <ArtifactCard flush title={count(data.total, "aviso del banco", "avisos del banco")} note={data.plata ? formatCop(data.plata) : undefined}>
      <ul className="divide-y divide-line border-t border-line">
        {data.avisos.map((n) => (
          <li key={n.id}>
            <button type="button" disabled={!n.pagoId} onClick={() => url.set({ detalle: n.pagoId }, true)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors enabled:hover:bg-ink/4 sm:px-5">
              <BankLogo bank={findBank(n.banco)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{n.quien ?? n.banco ?? "Aviso"}</span>
                <span className="block truncate text-sm text-ink-soft">{formatBogota(n.llego)}</span>
              </span>
              <span className="text-right">
                {n.monto === null ? null : <Money value={n.monto} className="block font-semibold" />}
                <span className="text-sm text-ink-soft">{n.conComprobante ? "Con comprobante" : "Sin comprobante"}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <More href="/avisos">Ver avisos</More>
    </ArtifactCard>
  );
}

const STATUS = [
  { key: "VERIFIED", look: paymentLook("VERIFIED", "WHATSAPP"), color: "bg-emerald-600" },
  { key: "UNCONFIRMED", look: paymentLook("PENDING", "BANK"), color: "bg-amber-400" },
  { key: "PENDING", look: paymentLook("PENDING", "WHATSAPP"), color: "bg-amber-400" },
  { key: "NOT_FOUND", look: paymentLook("NOT_FOUND", "WHATSAPP"), color: "bg-zinc-400" },
] as const;

function SummaryCard({ data }: { data: SummaryOutput }) {
  const { entro, comparacion: c, porEstado, sospechosos } = data;
  const up = (c?.cambioPlata ?? 0) >= 0;
  const url = `/pagos?${range(data.desde, data.hasta)}`;
  const shown = STATUS.filter((s) => porEstado[s.key].pagos);
  return (
    <ArtifactCard>
      <p className="text-sm text-ink-soft first-letter:uppercase">Entró {data.periodo}</p>
      <p className="mt-1 font-display text-[clamp(2rem,9vw,2.75rem)] leading-none font-bold tracking-[-0.045em]"><Money value={entro.plata} /></p>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
        {c?.cambioPlata != null ? (
          <span className={cn("inline-flex h-6 items-center gap-1 rounded-full pr-2.5 pl-1.5 font-medium tabular-nums", up ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900")}>
            <Icon icon={up ? ArrowUpRight01Icon : ArrowDownRight01Icon} className="size-4" strokeWidth={2.2} />
            {String(Math.abs(c.cambioPlata)).replace(".", ",")} %
          </span>
        ) : null}
        {c ? <span>{c.plata ? `${`frente a ${c.contra}`.replace(" a el ", " al ")}: ${formatCop(c.plata)}` : `Sin pagos ${c.contra} para comparar`}</span> : null}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-2">
        <Stat label="Pagos" value={String(entro.pagos)} />
        <Stat label="Promedio" value={formatCop(entro.ticketPromedio)} />
      </dl>
      {shown.length ? (
        <ul className="mt-3 divide-y divide-line">
          {shown.map(({ key, look, color }) => (
            <li key={key}>
              <Link href={`${url}&estado=${key}`} className="-mx-2 flex items-center gap-2.5 rounded-xl px-2 py-2.5 text-sm transition-colors hover:bg-ink/4">
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-[3px]", color)} />
                <span className="min-w-0 flex-1 truncate">{look.label}</span>
                <span className="text-ink-soft tabular-nums">{porEstado[key].pagos}</span>
                <span className="min-w-20 text-right font-medium tabular-nums">{formatCop(porEstado[key].plata)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {sospechosos.sinRevisar ? (
        <Link href="/sospechosos" className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-rose-100 px-3.5 py-2.5 text-sm font-medium text-rose-900 transition-opacity hover:opacity-85">
          {count(sospechosos.sinRevisar, "sospechoso sin revisar", "sospechosos sin revisar")} <Icon icon={ArrowRight01Icon} className="size-4" />
        </Link>
      ) : null}
    </ArtifactCard>
  );
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-0 rounded-2xl bg-ink/5 px-3.5 py-3">
    <dt className="truncate text-xs text-ink-soft">{label}</dt>
    <dd className="mt-0.5 truncate font-display text-xl font-semibold tracking-tight tabular-nums">{value}</dd>
  </div>
);

function BusinessCard({ data }: { data: BusinessOutput }) {
  const rows: { title: string; items: { id: string; icon?: ReactNode; name: string; note: string }[]; empty: string }[] = [
    { title: "Cuentas", empty: "Sin cuentas agregadas", items: data.cuentas.map((a) => ({ id: a.id, icon: <BankOf name={a.bancoClave} />, name: a.banco, note: [a.etiqueta, a.ultimos4 && `termina en ${a.ultimos4}`].filter(Boolean).join(", ") })) },
    { title: "Cajeros", empty: "Sin cajeros", items: data.cajeros.map((m) => ({ id: m.id, name: m.nombre, note: `${maskPhone(m.celular)}${m.activo ? "" : ", apagado"}` })) },
    {
      title: "Conexiones",
      empty: "",
      items: [
        { id: "gmail", name: "Gmail", note: data.gmail.conectado ? (data.gmail.correo ?? "Conectado") : "Sin conectar" },
        ...data.celulares.map((d, i) => ({ id: `cel-${i}`, name: d.nombre, note: d.ultimoAviso ? `Último aviso: ${d.ultimoAviso}` : "Conectado" })),
      ],
    },
  ];
  return (
    <ArtifactCard flush title={data.negocio}>
      <div className="divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <div key={r.title} className="px-4 py-3.5 sm:px-5">
            <p className="text-sm text-ink-soft">{r.title}</p>
            <ul className="mt-2 grid gap-2">
              {r.items.map((item) => (
                <li key={item.id} className="flex items-center gap-2.5">
                  {item.icon}
                  <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                  <span className="max-w-[55%] truncate text-sm text-ink-soft">{item.note}</span>
                </li>
              ))}
              {r.items.length ? null : <li className="text-sm">{r.empty}</li>}
            </ul>
          </div>
        ))}
      </div>
      <More href="/ajustes">Ver ajustes</More>
    </ArtifactCard>
  );
}

function BankOf({ name }: { name: string }) {
  const findBank = useFindBank();
  return <BankLogo bank={findBank(name)} />;
}
