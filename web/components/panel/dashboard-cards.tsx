"use client";

import { ArrowDownRight01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { BankLogo, useFindBank } from "@/components/ui/bank-logo";
import { Icon } from "@/components/ui/icon";
import { CountUp } from "@/components/ui/money";
import { cn } from "@/lib/cn";
import { formatCop, formatShort } from "@/lib/format";
import type { Dashboard, Insights } from "@/lib/types";

const EXPO = [0.16, 1, 0.3, 1] as const;
const GLIDE = { type: "spring", stiffness: 420, damping: 38 } as const;
/** Trama diagonal: lo que falta o lo que no se detalla. Se distingue del relleno sin depender del color. */
const hatch = (color: string) => ({ backgroundImage: `repeating-linear-gradient(135deg, ${color} 0 1.5px, transparent 1.5px 5px)` });
const HATCH_SOFT = hatch("color-mix(in oklab, var(--color-indigo) 38%, transparent)");

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
const dayNumber = (day: string) => Number(day.slice(8));
const payments = (n: number) => `${n} ${n === 1 ? "pago" : "pagos"}`;
const hourLabel = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? "a. m." : "p. m."}`;
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export const cardClass = "min-w-0 rounded-panel bg-card p-4 sm:p-6";

function Head({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-xl leading-tight font-semibold tracking-tight">{title}</h2>
        {note ? <p className="mt-0.5 text-sm opacity-70">{note}</p> : null}
      </div>
      {children}
    </div>
  );
}

const Nothing = ({ children }: { children: ReactNode }) => <p className="grid min-h-36 flex-1 place-items-center px-4 text-center text-sm text-balance opacity-70">{children}</p>;

/** Globo negro que se desliza de una columna a otra en vez de apagarse y prenderse. */
function Tip({ at, bottom, children }: { at: number; bottom: string; children: ReactNode }) {
  const shift = at < 0.2 ? "-18%" : at > 0.8 ? "-82%" : "-50%";
  return (
    <motion.div initial={{ opacity: 0, left: `${at * 100}%`, bottom, x: shift, y: 6 }} animate={{ opacity: 1, left: `${at * 100}%`, bottom, x: shift, y: 0 }} transition={GLIDE} className="pointer-events-none absolute z-20 mb-2 w-max rounded-2xl bg-ink px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-raised">
      {children}
    </motion.div>
  );
}

/** La tarjeta grande: lo de hoy contra ayer, y los últimos siete días. */
export function TodayCard({ data, insights, href }: { data: Dashboard; insights: Insights; href: string }) {
  const still = useReducedMotion();
  const [over, setOver] = useState<number | null>(null);
  const days = insights.days.slice(7);
  const max = Math.max(1, ...days.map((d) => d.amount));
  const today = data.totals.entered ?? data.totals.received;
  const before = insights.yesterdaySoFar;
  const change = before ? Math.round(((today - before) / before) * 100) : null;
  return (
    <section data-tour="kpis" className="@container relative flex h-full min-h-[25rem] flex-col rounded-panel bg-indigo p-5 text-white sm:p-6">
      <Link href={href} aria-label="Ver los pagos de hoy" className="absolute top-3 right-3 grid size-11 place-items-center rounded-2xl text-white transition-colors hover:bg-white/15">
        <Icon icon={ArrowUpRight01Icon} />
      </Link>
      <h2 className="font-medium">Entró hoy</h2>
      <p className="mt-3 font-display text-[clamp(2rem,16cqw,3.75rem)] leading-none font-bold tracking-[-0.045em] text-lime"><CountUp value={today} money /></p>
      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm">
        <span>{payments(data.kpis.verified + data.kpis.unconfirmed)}</span>
        {change === null ? null : (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/18 py-0.5 pr-2.5 pl-1.5 font-medium tabular-nums">
            <Icon icon={change < 0 ? ArrowDownRight01Icon : ArrowUpRight01Icon} className="size-4" /> {Math.abs(change)} % {change < 0 ? "menos" : "más"} que ayer a esta hora
          </span>
        )}
      </div>
      <div className="relative mt-auto flex max-h-80 min-h-52 flex-1 items-stretch gap-2 pt-12 sm:gap-2.5" onPointerLeave={() => setOver(null)}>
        {over !== null ? (
          <Tip at={(over + 0.5) / days.length} bottom={`${(days[over]!.amount / max) * 72 + 12}%`}>
            <span className="block font-medium capitalize">{WEEKDAYS[weekday(days[over]!.day)]} {dayNumber(days[over]!.day)}</span>
            <span className="block tabular-nums">{formatCop(days[over]!.amount)} en {payments(days[over]!.count)}</span>
          </Tip>
        ) : null}
        {days.map((d, i) => {
          const last = i === days.length - 1;
          return (
            <div key={d.day} tabIndex={0} role="img" aria-label={`${WEEKDAYS[weekday(d.day)]}: ${formatCop(d.amount)}`} onPointerEnter={() => setOver(i)} onFocus={() => setOver(i)} onBlur={() => setOver(null)} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2 rounded-2xl outline-none">
              <div className="flex min-h-0 flex-1 items-end">
                <motion.span initial={still ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.9, delay: 0.1 + i * 0.05, ease: EXPO }} style={{ height: `max(${(d.amount / max) * 100}%, 0.75rem)` }} className={cn("block w-full origin-bottom rounded-full transition-opacity duration-200", last ? "bg-lime" : d.amount ? "bg-white" : "bg-white/25", over !== null && over !== i && "opacity-55")} />
              </div>
              <span className={cn("text-center text-xs uppercase", last ? "font-semibold" : "opacity-85")}>{WEEKDAYS[weekday(d.day)]![0]}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const TICKS = 56;

/** De los comprobantes que llegaron, cuántos tienen plata detrás. Una rayita por cada parte. */
export function ReceiptsCard({ receipts }: { receipts: Insights["receipts"] }) {
  const { verified, pending, notFound } = receipts;
  const total = verified + pending + notFound;
  const a = total ? Math.round((verified / total) * TICKS) : 0;
  const b = total ? a + Math.ceil((pending / total) * TICKS) : 0;
  return (
    <section className={cn(cardClass, "flex flex-col")}>
      <Head title="Comprobantes que sí entraron" note="Últimos 7 días" />
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-1 pt-5">
        <p className="font-display text-5xl leading-none font-bold tracking-[-0.045em]"><CountUp value={percent(verified, total)} /> %</p>
        <p className="text-sm text-ink-soft">{total ? `${verified} de ${total}` : "Ninguno todavía"}</p>
      </div>
      <div aria-hidden className="mt-4 flex h-11 gap-[3px]">
        {Array.from({ length: TICKS }, (_, i) => (
          <motion.span key={i} initial={{ opacity: 0, scaleY: 0.3 }} animate={{ opacity: 1, scaleY: 1 }} transition={{ duration: 0.4, delay: i * 0.009, ease: EXPO }} className={cn("flex-1 rounded-full", i < a ? "bg-emerald-600" : i < b ? "bg-amber-400" : "bg-ink/10", i % 2 && "max-sm:hidden")} />
        ))}
      </div>
      <ul className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
        <Key className="bg-emerald-600">{verified} confirmados</Key>
        <Key className="bg-amber-400">{pending} esperando</Key>
        <Key className="bg-ink/20">{notFound} no encontrados</Key>
      </ul>
    </section>
  );
}

const Key = ({ className, children }: { className: string; children: ReactNode }) => <li className="flex items-center gap-1.5 whitespace-nowrap tabular-nums"><span className={cn("size-2.5 rounded-[3px]", className)} /> {children}</li>;

/** Lo de hoy que pide una mirada. Cada fila abre su lista. */
export function ReviewCard({ kpis }: { kpis: Dashboard["kpis"] }) {
  const rows = [
    { href: "/pagos?estado=PENDING", label: "Esperando al banco", note: "Comprobantes sin aviso", value: kpis.pending, tone: "bg-amber-100 text-amber-900" },
    { href: "/pagos?estado=UNCONFIRMED", label: "Sin comprobante", note: "El banco avisó, nadie mandó la foto", value: kpis.unconfirmed, tone: "bg-lilac/45 text-ink" },
    { href: "/sospechosos", label: "Ojo con estos", note: "Repetidos o de otra cuenta", value: kpis.suspicious, tone: "bg-rose-100 text-rose-900" },
  ];
  return (
    <section className={cn(cardClass, "flex flex-col pb-3 sm:pb-3")}>
      <Head title="Para revisar hoy" />
      <ul className="-mx-2 mt-auto grid grid-cols-1 gap-0.5 pt-3">
        {rows.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="group flex min-h-13 items-center gap-3 rounded-2xl px-2 py-1.5 transition-colors hover:bg-ink/5">
              <span className={cn("grid h-10 min-w-10 place-items-center rounded-xl px-2 font-display text-xl font-bold tabular-nums", r.value ? r.tone : "bg-ink/6 text-ink-soft")}><CountUp value={r.value} /></span>
              <span className="min-w-0 flex-1 leading-tight"><span className="block truncate font-medium">{r.label}</span><span className="block truncate text-sm text-ink-soft">{r.note}</span></span>
              <Icon icon={ArrowUpRight01Icon} className="size-4.5 text-ink-soft transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const SLICES = ["var(--color-indigo)", "var(--color-ink)", "var(--color-lime-deep)", "var(--color-lilac)"];
const OTHERS = "color-mix(in oklab, var(--color-ink) 16%, transparent)";
const R = 46;
const STROKE = 12;
/** Cada punta redonda se come medio grosor; el resto es aire entre partes. */
const PAD = (STROKE / 2 / R) * (180 / Math.PI) + 2;

const polar = (deg: number, r = R) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [60 + r * Math.cos(a), 60 + r * Math.sin(a)] as const;
};

/** Dona partida: por qué banco entra la plata. La lista de al lado repite las cifras. */
export function BanksCard({ banks, week }: { banks: Insights["banks"]; week: Insights["week"] }) {
  const still = useReducedMotion();
  const findBank = useFindBank();
  const [over, setOver] = useState<number | null>(null);
  const color = (i: number) => (banks[i]!.name === "Otros" ? OTHERS : (SLICES[i] ?? OTHERS));
  // Una parte muy pequeña igual se tiene que ver: ninguna baja de lo que ocupan sus dos puntas.
  const raw = banks.map((b) => Math.max((b.amount / Math.max(week.amount, 1)) * 360, PAD * 2 + 1));
  const scale = 360 / raw.reduce((a, b) => a + b, 0);
  const arcs = raw.map((span, i) => {
    const start = raw.slice(0, i).reduce((a, b) => a + b, 0) * scale;
    const end = start + span * scale;
    const [from, to] = [start + PAD, Math.max(end - PAD, start + PAD + 0.1)];
    const [x1, y1] = polar(from);
    const [x2, y2] = polar(to);
    return { d: `M ${x1} ${y1} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`, middle: (start + end) / 2 };
  });
  const shown = over === null ? null : banks[over];
  return (
    <section className={cn(cardClass, "@container flex flex-col")}>
      <Head title="Por dónde entra" note="Últimos 7 días" />
      {!banks.length ? (
        <Nothing>Con tu primer pago ves aquí qué banco te mueve más plata.</Nothing>
      ) : (
        <div className="mt-5 grid flex-1 grid-cols-1 items-center gap-6 @[21rem]:grid-cols-[10.5rem_minmax(0,1fr)] @[21rem]:gap-4 @md:grid-cols-[minmax(9rem,12.5rem)_minmax(0,1fr)] @md:gap-6" onPointerLeave={() => setOver(null)}>
          <div className="relative mx-auto aspect-square w-full max-w-50">
            <svg viewBox="0 0 120 120" aria-hidden className="size-full overflow-visible">
              {banks.length === 1 ? (
                <motion.circle cx="60" cy="60" r={R} fill="none" stroke={color(0)} strokeWidth={STROKE} initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: EXPO }} transform="rotate(-90 60 60)" />
              ) : (
                arcs.map((arc, i) => (
                  <motion.path key={banks[i]!.name} d={arc.d} fill="none" stroke={color(i)} strokeLinecap="round" onPointerEnter={() => setOver(i)} initial={still ? false : { pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: over === null || over === i ? 1 : 0.28, strokeWidth: over === i ? STROKE + 2.5 : STROKE }} transition={{ pathLength: { duration: 0.9, delay: i * 0.12, ease: EXPO }, default: { duration: 0.25 } }} />
                ))
              )}
            </svg>
            {banks.length > 1
              ? arcs.map((arc, i) => {
                  const share = percent(banks[i]!.amount, week.amount);
                  const [x, y] = polar(arc.middle);
                  return share >= 9 ? (
                    <motion.span key={banks[i]!.name} aria-hidden initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + i * 0.1, duration: 0.4, ease: EXPO }} style={{ left: `${(x / 120) * 100}%`, top: `${(y / 120) * 100}%` }} className="pointer-events-none absolute -mt-3 -ml-5 grid h-6 w-10 place-items-center rounded-full bg-card text-xs font-semibold shadow-float tabular-nums">
                      {share} %
                    </motion.span>
                  ) : null;
                })
              : null}
            <p className="pointer-events-none absolute inset-0 grid place-content-center px-7 text-center">
              <span className="truncate text-xs text-ink-soft">{shown ? shown.name : "Total"}</span>
              <span className="font-display text-xl leading-tight font-bold tracking-tight tabular-nums">{formatShort(shown ? shown.amount : week.amount)}</span>
            </p>
          </div>
          <ul className="-mx-2 grid grid-cols-1 gap-0.5">
            {banks.map((b, i) => (
              <li key={b.name} onPointerEnter={() => setOver(i)} className={cn("flex min-h-10 items-center gap-2.5 rounded-xl px-2 text-sm transition-colors", over === i && "bg-ink/5")}>
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: color(i) }} />
                {findBank(b.name) ? <span className="contents @[21rem]:hidden @md:contents"><BankLogo bank={findBank(b.name)} size="sm" /></span> : null}
                <span className="min-w-0 flex-1 truncate">{b.name}</span>
                <span className="font-medium tabular-nums">{formatShort(b.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Una sola barra apilada y la lista de quiénes pesan más. */
export function PayersCard({ payers, week }: { payers: Insights["payers"]; week: Insights["week"] }) {
  const still = useReducedMotion();
  const others = Math.max(0, week.amount - payers.reduce((sum, p) => sum + p.amount, 0));
  const othersCount = Math.max(0, week.count - payers.reduce((sum, p) => sum + p.count, 0));
  const rows = [...payers.map((p, i) => ({ ...p, color: SLICES[i]!, rest: false })), ...(othersCount ? [{ name: "Los demás", amount: others, count: othersCount, color: "", rest: true }] : [])];
  return (
    <section className={cn(cardClass, "@container flex flex-col")}>
      <Head title="Quién más te paga" note="Últimos 7 días" />
      {!payers.length ? (
        <Nothing>Cuando los pagos traigan nombre, aquí salen tus mejores clientes.</Nothing>
      ) : (
        <div className="mt-5 flex min-h-52 flex-1 gap-4 @sm:gap-5">
          <div aria-hidden className="flex w-11 shrink-0 flex-col gap-1 @sm:w-16">
            {rows.map((r, i) => (
              <motion.span key={r.name} initial={still ? false : { scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ duration: 0.7, delay: i * 0.07, ease: EXPO }} style={{ flexGrow: Math.max(r.amount, 1), background: r.rest ? undefined : r.color, ...(r.rest ? HATCH_SOFT : {}) }} className="min-h-2.5 basis-0 origin-top rounded-xl" />
            ))}
          </div>
          <ul className="grid min-w-0 flex-1 grid-cols-1 content-between gap-1">
            {rows.map((r) => (
              <li key={r.name} className="flex min-h-9 items-center gap-2.5 text-sm">
                <span className={cn("size-2.5 shrink-0 rounded-full", r.rest && "border border-ink-faint")} style={{ background: r.color || undefined }} />
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <span className="hidden text-ink-soft tabular-nums @xs:inline">{percent(r.amount, week.amount)} %</span>
                <span className="text-right font-medium @xs:min-w-17 tabular-nums">{formatShort(r.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Catorce días en columnas: abajo lo que entró, encima y con trama lo que mostraron y no entró. */
export function DaysCard({ insights }: { insights: Insights }) {
  const still = useReducedMotion();
  const { days, week, previousWeek } = insights;
  const [over, setOver] = useState<number | null>(null);
  const lit = over ?? days.length - 1;
  const max = Math.max(1, ...days.map((d) => d.amount + d.missing));
  const change = previousWeek.amount ? Math.round(((week.amount - previousWeek.amount) / previousWeek.amount) * 100) : null;
  const top = (i: number) => (days[i]!.amount + days[i]!.missing) / max;
  return (
    <section className={cn(cardClass, "flex flex-col")}>
      <Head title="Últimos 14 días">
        <p className="text-right text-sm text-ink-soft">
          <span className="block font-display text-lg leading-tight font-bold text-ink tabular-nums">{formatShort(week.amount)}</span>
          en 7 días{change === null ? "" : `, ${Math.abs(change)} % ${change < 0 ? "menos" : "más"}`}
        </p>
      </Head>
      <ul className="mt-1 flex gap-4 text-sm text-ink-soft">
        <Key className="bg-indigo">Entró</Key>
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={HATCH_SOFT} /> Lo mostraron y no entró</li>
      </ul>
      <div className="relative mt-auto flex h-64 gap-1 pt-16 sm:gap-2 lg:h-72 xl:gap-3" onPointerLeave={() => setOver(null)}>
        {over !== null ? (
          <Tip at={(over + 0.5) / days.length} bottom={`${top(over) * 68 + 11}%`}>
            <span className="block font-medium capitalize">{WEEKDAYS[weekday(days[over]!.day)]} {dayNumber(days[over]!.day)}</span>
            <span className="block tabular-nums">{formatCop(days[over]!.amount)} en {payments(days[over]!.count)}</span>
            {days[over]!.missing ? <span className="block tabular-nums opacity-80">{formatCop(days[over]!.missing)} no entró</span> : null}
          </Tip>
        ) : null}
        {days.map((d, i) => (
          <div key={d.day} tabIndex={0} role="img" aria-label={`${WEEKDAYS[weekday(d.day)]} ${dayNumber(d.day)}: entró ${formatCop(d.amount)}, no entró ${formatCop(d.missing)}`} onPointerEnter={() => setOver(i)} onFocus={() => setOver(i)} onBlur={() => setOver(null)} className="flex h-full min-w-0 flex-1 flex-col gap-2 rounded-xl outline-none">
            <div className="flex min-h-0 flex-1 flex-col justify-end">
              <motion.div initial={still ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.9, delay: i * 0.035, ease: EXPO }} style={{ height: `max(${top(i) * 100}%, 0.5rem)` }} className="flex origin-bottom flex-col gap-1">
                {d.missing ? <span style={{ flexGrow: d.missing, ...HATCH_SOFT }} className="min-h-2 basis-0 rounded-lg sm:rounded-xl" /> : null}
                <span style={{ flexGrow: Math.max(d.amount, 1) }} className={cn("min-h-2 basis-0 rounded-lg transition-colors duration-300 sm:rounded-xl", !d.amount ? "bg-ink/8" : i === lit ? "bg-indigo" : "bg-lilac")} />
              </motion.div>
            </div>
            <span className={cn("text-center text-xs whitespace-nowrap transition-colors", i === lit ? "font-semibold text-indigo" : "text-ink-soft")}>
              <span className="hidden sm:inline">{WEEKDAYS[weekday(d.day)]!.slice(0, 3)} </span>{dayNumber(d.day)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Curva suave que no se pasa de los puntos (cúbica monótona). */
function smooth(points: (readonly [number, number])[]) {
  const slope = points.slice(1).map(([x, y], i) => (y - points[i]![1]) / (x - points[i]![0]));
  const tangent = points.map((_, i) => {
    const [a, b] = [slope[i - 1], slope[i]];
    if (a === undefined || b === undefined) return a ?? b ?? 0;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return points.reduce((path, [x, y], i) => {
    if (!i) return `M ${x} ${y}`;
    const [px, py] = points[i - 1]!;
    const third = (x - px) / 3;
    return `${path} C ${px + third} ${py + tangent[i - 1]! * third}, ${x - third} ${y - tangent[i]! * third}, ${x} ${y}`;
  }, "");
}

/** Tarjeta negra: el pulso del día, hora por hora, hasta la hora actual. */
export function HoursCard({ byHour }: { byHour: Dashboard["byHour"] }) {
  const still = useReducedMotion();
  const fade = useId();
  const [over, setOver] = useState<number | null>(null);
  const now = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Bogota" }).format(new Date()));
  const busy = byHour.filter((h) => h.verified).map((h) => h.hour);
  const from = Math.min(6, now, ...busy);
  const to = Math.max(now, from + 3, ...busy);
  const hours = Array.from({ length: to - from + 1 }, (_, i) => ({ hour: from + i, amount: byHour.find((h) => h.hour === from + i)?.verified ?? 0 }));
  const max = Math.max(1, ...hours.map((h) => h.amount));
  const best = hours.reduce((a, b) => (b.amount > a.amount ? b : a));
  const at = (i: number) => i / (hours.length - 1);
  const line = smooth(hours.map((h, i) => [at(i) * 100, 96 - (h.amount / max) * 88] as const));
  const dot = over ?? hours.length - 1;
  return (
    <section className="flex h-full min-h-72 min-w-0 flex-col rounded-panel bg-ink p-5 text-white sm:p-6">
      <h2 className="font-medium">Hoy por hora</h2>
      <p className="mt-2.5 font-display text-4xl leading-none font-bold tracking-[-0.045em]">{best.amount ? hourLabel(best.hour) : "Sin pagos"}</p>
      <p className="mt-2 mb-6 text-sm text-white/75">{best.amount ? `Tu mejor hora, con ${formatCop(best.amount)}` : "La línea sube con el primer pago"}</p>
      <div className="relative mt-auto max-h-52 min-h-32 flex-1 pt-2" onPointerLeave={() => setOver(null)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
          <defs><linearGradient id={fade} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--color-lime)" stopOpacity="0.42" /><stop offset="1" stopColor="var(--color-lime)" stopOpacity="0" /></linearGradient></defs>
          <motion.path d={`${line} L 100 100 L 0 100 Z`} fill={`url(#${fade})`} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.5 }} />
          <motion.path d={line} fill="none" stroke="var(--color-lime)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
        </svg>
        <motion.span aria-hidden initial={false} animate={{ left: `${at(dot) * 100}%`, top: `${96 - (hours[dot]!.amount / max) * 88}%` }} transition={GLIDE} className="absolute -mt-1.5 -ml-1.5 size-3 rounded-full bg-white ring-4 ring-white/25" />
        {over !== null ? (
          <motion.div initial={{ opacity: 0, left: `${at(over) * 100}%` }} animate={{ opacity: 1, left: `${at(over) * 100}%`, x: at(over) < 0.25 ? "-10%" : at(over) > 0.75 ? "-90%" : "-50%" }} transition={GLIDE} className="pointer-events-none absolute -top-12 z-10 w-max rounded-xl bg-white px-3 py-1.5 text-xs text-ink shadow-raised">
            <span className="font-medium">{hourLabel(hours[over]!.hour)}</span> <span className="tabular-nums">{formatCop(hours[over]!.amount)}</span>
          </motion.div>
        ) : null}
        <div className="absolute inset-y-0 -inset-x-2 flex">
          {hours.map((h, i) => <span key={h.hour} role="img" aria-label={`${hourLabel(h.hour)}: ${formatCop(h.amount)}`} onPointerEnter={() => setOver(i)} className="flex-1" />)}
        </div>
      </div>
      <div aria-hidden className="mt-3 flex justify-between text-xs text-white/75"><span>{hourLabel(from)}</span><span>{hourLabel(Math.round((from + to) / 2))}</span><span>{to === now ? "Ahora" : hourLabel(to)}</span></div>
    </section>
  );
}

const BLOCKS = ["6", "9", "12", "3", "6", "9"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
/** De a tres horas desde las 6 a. m.; la madrugada va con la primera. */
const block = (hour: number) => Math.max(0, Math.floor((hour - 6) / 3));
const blockName = (i: number) => `${hourLabel(6 + i * 3)} a ${hourLabel((9 + i * 3) % 24)}`;

/** Cuatro semanas en una cuadrícula: más oscuro, más pagos. */
export function HeatCard({ heat }: { heat: Insights["heat"] }) {
  const [over, setOver] = useState<{ day: number; slot: number } | null>(null);
  const cells = new Map<string, number>();
  for (const h of heat) cells.set(`${h.weekday}-${block(h.hour)}`, (cells.get(`${h.weekday}-${block(h.hour)}`) ?? 0) + h.count);
  const max = Math.max(1, ...cells.values());
  const [bestKey] = [...cells].sort((a, b) => b[1] - a[1])[0] ?? [];
  const focus = over ?? (bestKey ? { day: Number(bestKey.split("-")[0]), slot: Number(bestKey.split("-")[1]) } : null);
  return (
    <section className={cn(cardClass, "flex flex-col")}>
      <Head title="Tus mejores horas" note="Últimas 4 semanas" />
      {!focus ? (
        <Nothing>Con unos días de ventas, aquí ves cuándo se llena tu negocio.</Nothing>
      ) : (
        <>
          <p className="mt-4 text-sm"><span className="font-medium capitalize">{WEEKDAYS[focus.day]}</span>, {blockName(focus.slot)}: <span className="font-medium tabular-nums">{payments(cells.get(`${focus.day}-${focus.slot}`) ?? 0)}</span></p>
          <div className="mt-3 grid flex-1 grid-cols-[2rem_repeat(6,minmax(0,1fr))] gap-1.5" onPointerLeave={() => setOver(null)}>
            {ORDER.map((day, row) => [
              <span key={day} className="self-center text-xs text-ink-soft capitalize">{WEEKDAYS[day]!.slice(0, 3)}</span>,
              ...BLOCKS.map((_, slot) => {
                const count = cells.get(`${day}-${slot}`) ?? 0;
                return (
                  <motion.span key={`${day}-${slot}`} role="img" aria-label={`${WEEKDAYS[day]}, ${blockName(slot)}: ${payments(count)}`} onPointerEnter={() => setOver({ day, slot })} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, delay: (row + slot) * 0.025, ease: EXPO }} style={{ background: count ? `color-mix(in oklab, var(--color-indigo) ${Math.round(14 + (count / max) * 86)}%, var(--color-card))` : "color-mix(in oklab, var(--color-ink) 5%, transparent)" }} className={cn("min-h-8 rounded-xl transition-shadow", focus.day === day && focus.slot === slot && "shadow-[0_0_0_2px_var(--color-card),0_0_0_4px_var(--color-ink)]")} />
                );
              }),
            ])}
            <span />
            {BLOCKS.map((b, i) => <span key={i} aria-hidden className="text-xs whitespace-nowrap text-ink-soft">{b}<span className="hidden sm:inline"> {i < 2 ? "a. m." : "p. m."}</span><span className="sm:hidden"> {i < 2 ? "am" : "pm"}</span></span>)}
          </div>
        </>
      )}
    </section>
  );
}
