"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/cn";

/** Filtro de una sola opción. En el celular se desliza de lado. */
export function Tabs<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (value: T) => void; options: { value: T; label: string; count?: number }[]; label: string; className?: string }) {
  const id = useId();
  return (
    <div className={cn("-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0", className)}>
      <div role="group" aria-label={label} className="inline-flex gap-1 rounded-2xl bg-ink/6 p-1">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button key={option.value} type="button" aria-pressed={active} onClick={() => onChange(option.value)} className={cn("relative h-10 rounded-xl px-4 text-sm font-medium whitespace-nowrap transition-colors", active ? "text-ink" : "text-ink-soft hover:text-ink")}>
              {active ? <motion.span layoutId={id} transition={{ type: "spring", stiffness: 460, damping: 38 }} className="absolute inset-0 rounded-xl bg-card shadow-sm" /> : null}
              <span className="relative">
                {option.label}
                {option.count ? <span className="ml-1.5 text-ink-soft tabular-nums">{option.count}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
