"use client";

import { motion } from "motion/react";
import { formatCop, formatShort } from "@/lib/format";
import type { Dashboard } from "@/lib/types";

const label = (h: number) => `${h % 12 || 12} ${h < 12 ? "a. m." : "p. m."}`;

/** Plata por hora: verde lo verificado, ámbar lo que falta confirmar. */
export function HourChart({ data }: { data: Dashboard["byHour"] }) {
  const byHour = new Map(data.map((d) => [d.hour, d]));
  const from = Math.min(6, ...data.map((d) => d.hour));
  const to = Math.max(22, ...data.map((d) => d.hour));
  const hours = Array.from({ length: to - from + 1 }, (_, i) => byHour.get(from + i) ?? { hour: from + i, verified: 0, pending: 0 });
  const max = Math.max(1, ...hours.map((h) => h.verified + h.pending));

  return (
    <figure>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="font-display text-xl font-semibold tracking-tight">Hoy por hora</h2>
        <span className="flex gap-4 text-sm text-ink-soft">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-emerald-600" /> Verificado</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-amber-400" /> Esperando</span>
        </span>
      </figcaption>
      <div className="relative mt-6">
        <span className="absolute -top-1 right-0 text-xs text-ink-soft tabular-nums">{max > 1 ? `Máximo ${formatShort(max)}` : null}</span>
        <div className="flex h-48 items-end gap-1 border-b border-line pt-6 sm:gap-1.5">
          {hours.map((h, i) => {
            const total = h.verified + h.pending;
            return (
              <div key={h.hour} tabIndex={total ? 0 : -1} aria-label={total ? `${label(h.hour)}: ${formatCop(h.verified)} verificado, ${formatCop(h.pending)} esperando` : undefined} className="group/bar relative flex h-full flex-1 flex-col justify-end rounded-t-md">
                {total ? (
                  <>
                    <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, delay: i * 0.025, ease: [0.16, 1, 0.3, 1] }} style={{ height: `${Math.max(3, (total / max) * 100)}%` }} className="flex origin-bottom flex-col gap-0.5 overflow-hidden rounded-t-md transition-opacity group-hover/bar:opacity-80">
                      {h.pending ? <div className="bg-amber-400" style={{ flexGrow: h.pending }} /> : null}
                      {h.verified ? <div className="bg-emerald-600" style={{ flexGrow: h.verified }} /> : null}
                    </motion.div>
                    <div className={`pointer-events-none absolute bottom-full z-10 mb-1 w-max rounded-xl bg-ink px-3 py-2 text-xs text-white opacity-0 shadow-raised transition-opacity group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100 ${i < 3 ? "left-0" : i > hours.length - 4 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                      <p className="font-medium">{label(h.hour)}</p>
                      <p className="mt-1 tabular-nums">{formatCop(h.verified)} verificado</p>
                      <p className="tabular-nums">{formatCop(h.pending)} esperando</p>
                    </div>
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
        <div aria-hidden className="mt-2 flex gap-1 text-[0.6875rem] text-ink-soft sm:gap-1.5">
          {hours.map((h, i) => (
            <span key={h.hour} className="relative h-4 flex-1">
              {i % 4 === 0 ? <span className={`absolute whitespace-nowrap ${i === 0 ? "left-0" : i === hours.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>{label(h.hour)}</span> : null}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
