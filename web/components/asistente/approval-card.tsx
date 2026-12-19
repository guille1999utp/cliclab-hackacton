"use client";

import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { toolLabel, type ToolPart } from "@/lib/assistant";

/** Nada cambia sin pasar por aquí. Cada línea la calcula el API con los datos reales. */
export function ApprovalCard({ parts, disabled, onAnswer }: { parts: ToolPart[]; disabled: boolean; onAnswer: (ids: string[], approved: boolean) => void }) {
  const ids = parts.flatMap((p) => (p.approval ? [p.approval.id] : []));
  return (
    <motion.section initial={{ opacity: 0, y: 14, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ type: "spring", stiffness: 280, damping: 28 }} aria-label="Confirmar" className="overflow-hidden rounded-3xl bg-card">
      <div className="bg-linear-to-b from-lilac/55 to-transparent px-4 pt-4 sm:px-5">
        <p className="text-sm text-ink-soft">¿Lo hago?</p>
      </div>
      <div className="grid gap-5 px-4 pb-4 sm:px-5">
        {parts.map((part) => {
          const [title, ...lines] = (part.approval?.requestReason ?? toolLabel(part.toolName).doing).split("\n");
          return (
            <div key={part.toolCallId}>
              <h3 className="mt-0.5 font-display text-xl leading-tight font-semibold tracking-tight text-balance">{title}</h3>
              {lines.length ? (
                <ul className="mt-3 max-h-72 divide-y divide-line overflow-y-auto">
                  {lines.map((line, i) => (
                    <Line key={i} text={line} />
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}
        <div className="flex flex-wrap gap-2">
          <Button disabled={disabled} onClick={() => onAnswer(ids, true)} className="flex-1 sm:flex-none">Sí, hazlo</Button>
          <Button variant="soft" disabled={disabled} onClick={() => onAnswer(ids, false)} className="flex-1 sm:flex-none">Mejor no</Button>
        </div>
      </div>
    </motion.section>
  );
}

/** «Nombre: antes → ahora», «Dato: valor» o una frase suelta. */
function Line({ text }: { text: string }) {
  if (text.startsWith("Ojo:")) return <li className="py-2.5 text-sm font-medium text-amber-900">{text}</li>;
  const cut = text.lastIndexOf(": ");
  const name = cut < 0 ? text : text.slice(0, cut);
  const [before, after] = (cut < 0 ? "" : text.slice(cut + 2)).split(" → ");
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5 text-sm">
      <span className="min-w-0">{name}</span>
      {before ? (
        <span className="ml-auto inline-flex items-center gap-1.5 text-right">
          <span className={after ? "text-ink-soft" : "font-medium"}>{before}</span>
          {after ? (
            <>
              <Icon icon={ArrowRight01Icon} className="size-3.5 text-ink-faint" />
              <span className="font-medium">{after}</span>
            </>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}
