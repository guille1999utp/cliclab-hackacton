"use client";

import { ChartColumnIcon, TableIcon } from "@hugeicons/core-free-icons";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { BankLogo, useFindBank } from "@/components/ui/bank-logo";
import { Icon } from "@/components/ui/icon";
import { totalNote, type ChartOutput } from "@/lib/assistant";
import { cn } from "@/lib/cn";
import { formatCop, formatShort } from "@/lib/format";
import { ArtifactCard } from "./artifact-card";

const EXPO = [0.16, 1, 0.3, 1] as const;
const short = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
const noon = (day: string) => new Date(`${day.length === 7 ? `${day}-01` : day}T12:00:00Z`);

export const dayLabel = (day: string) => long.format(noon(day));

function names(agrupar: ChartOutput["agrupar"], nombre: string) {
  if (agrupar === "dia") return { axis: short.format(noon(nombre)).replace(" de ", " ").replace(".", ""), full: dayLabel(nombre) };
  if (agrupar === "mes") return { axis: month.format(noon(nombre)).split(" ")[0]!, full: month.format(noon(nombre)) };
  if (agrupar === "dia_de_la_semana") return { axis: nombre.slice(0, 3), full: nombre };
  return { axis: nombre, full: nombre };
}

/** Una sola serie y un solo color: el título ya dice qué se mide. Las cifras también se ven en tabla. */
export function ChartCard({ chart }: { chart: ChartOutput }) {
  const [table, setTable] = useState(false);
  const { data, medida } = chart;
  const value = (d: ChartOutput["data"][number]) => d[medida];
  const show = (n: number) => (medida === "plata" ? formatCop(n) : `${n} ${n === 1 ? "pago" : "pagos"}`);
  const rows = data.map((d) => ({ ...names(chart.agrupar, d.nombre), nombre: d.nombre, value: value(d), plata: d.plata, pagos: d.pagos }));
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ArtifactCard
      title={chart.titulo}
      note={`${chart.periodo}, ${totalNote(chart.total)}`}
      action={
        data.length ? (
          <button type="button" onClick={() => setTable(!table)} aria-label={table ? "Ver la gráfica" : "Ver las cifras"} title={table ? "Ver la gráfica" : "Ver las cifras"} className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink/6 transition-colors hover:bg-ink/10">
            <Icon icon={table ? ChartColumnIcon : TableIcon} className="size-4.5" />
          </button>
        ) : null
      }
    >
      {!chart.total.pagos ? (
        <p className="pb-2 text-ink-soft">No hay pagos para graficar en ese tiempo.</p>
      ) : table ? (
        <ul className="max-h-80 divide-y divide-line overflow-y-auto">
          {rows.map((r) => (
            <li key={r.nombre} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <span className="min-w-0 truncate first-letter:uppercase">{r.full}</span>
              <span className="shrink-0 text-right tabular-nums"><span className="font-medium">{formatCop(r.plata)}</span> <span className="text-ink-soft">en {r.pagos}</span></span>
            </li>
          ))}
        </ul>
      ) : chart.tiempo ? (
        <Columns rows={rows} max={max} money={medida === "plata"} show={show} />
      ) : (
        <Bars rows={rows} max={max} show={show} logos={chart.agrupar === "banco"} />
      )}
    </ArtifactCard>
  );
}

interface Row {
  axis: string;
  full: string;
  nombre: string;
  value: number;
  plata: number;
  pagos: number;
}

function Columns({ rows, max, money, show }: { rows: Row[]; max: number; money: boolean; show: (n: number) => string }) {
  const still = useReducedMotion();
  const best = rows.findIndex((r) => r.value === max);
  const every = Math.ceil(rows.length / 6);
  const dense = rows.length > 16;
  return (
    <div className="pt-7">
      <div className={cn("flex h-44 items-end border-b border-line sm:h-52", dense ? "gap-0.5" : "gap-1.5 sm:gap-2.5")}>
        {rows.map((r, i) => (
          <div key={r.nombre} tabIndex={r.value ? 0 : -1} role="img" aria-label={`${r.full}: ${show(r.value)}`} className="group/bar relative flex h-full min-w-0 flex-1 items-end justify-center">
            {r.value ? (
              <motion.span initial={still ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, delay: Math.min(i * 0.03, 0.5), ease: EXPO }} style={{ height: `${Math.max(2, (r.value / max) * 100)}%` }} className="block w-full max-w-6 origin-bottom rounded-t-[4px] bg-indigo transition-opacity group-hover/bar:opacity-75" />
            ) : null}
            {i === best ? <span className={cn("pointer-events-none absolute -top-6 text-xs font-medium whitespace-nowrap tabular-nums group-hover/bar:opacity-0", i < 2 ? "left-0" : i > rows.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2")}>{money ? formatShort(r.value) : r.value}</span> : null}
            <span className={cn("pointer-events-none absolute bottom-full z-10 mb-1 w-max rounded-xl bg-ink px-3 py-2 text-xs text-white opacity-0 shadow-raised transition-opacity group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100", i < rows.length / 3 ? "left-0" : i > (rows.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2")}>
              <span className="block font-medium first-letter:uppercase">{r.full}</span>
              <span className="mt-0.5 block tabular-nums">{formatCop(r.plata)} en {r.pagos} {r.pagos === 1 ? "pago" : "pagos"}</span>
            </span>
          </div>
        ))}
      </div>
      <div aria-hidden className={cn("mt-2 flex text-[0.6875rem] text-ink-soft", dense ? "gap-0.5" : "gap-1.5 sm:gap-2.5")}>
        {rows.map((r, i) => (
          <span key={r.nombre} className="relative h-4 min-w-0 flex-1">
            {i % every === 0 ? <span className={cn("absolute whitespace-nowrap", i === 0 && rows.length > 8 ? "left-0" : i === rows.length - 1 && rows.length > 8 ? "right-0" : "left-1/2 -translate-x-1/2")}>{r.axis}</span> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function Bars({ rows, max, show, logos }: { rows: Row[]; max: number; show: (n: number) => string; logos: boolean }) {
  const still = useReducedMotion();
  const findBank = useFindBank();
  return (
    <ul className="grid gap-3.5">
      {rows.map((r, i) => (
        <li key={r.nombre}>
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {logos && findBank(r.nombre) ? <BankLogo bank={findBank(r.nombre)} size="sm" /> : null}
              <span className="truncate">{r.full}</span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">{show(r.value)}</span>
          </div>
          <motion.span initial={still ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.7, delay: i * 0.05, ease: EXPO }} style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }} className="mt-1.5 block h-2.5 origin-left rounded-r-[4px] bg-indigo" />
        </li>
      ))}
    </ul>
  );
}
