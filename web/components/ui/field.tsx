"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/cn";

export const inputClass =
  "w-full rounded-field bg-(--field-fill) text-ink ring-1 ring-(--field-line) transition-shadow outline-none placeholder:text-ink-soft focus-visible:ring-2 focus-visible:ring-indigo focus-visible:outline-none aria-invalid:ring-2 aria-invalid:ring-danger";

interface FieldProps extends Omit<ComponentProps<"input">, "size" | "prefix"> {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  /** Texto fijo a la izquierda (+57). */
  prefix?: string;
  big?: boolean;
  hideLabel?: boolean;
}

/** Etiqueta arriba, ayuda y error abajo. El error entra con desenfoque. */
export function Field({ label, hint, error, prefix, big = false, hideLabel = false, className, ...rest }: FieldProps) {
  const id = useId();
  return (
    <div className={cn("grid gap-2", className)}>
      <label htmlFor={id} className={cn("text-sm font-medium", hideLabel && "sr-only")}>
        {label}
      </label>
      <div className="relative">
        {prefix ? <span className={cn("pointer-events-none absolute inset-y-0 left-4 flex items-center text-ink-soft", big && "left-5 text-xl")}>{prefix}</span> : null}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-help` : undefined}
          className={cn(inputClass, big ? "h-16 rounded-[1.25rem] px-5 text-xl" : "h-12 px-4 text-base", prefix && (big ? "pl-18" : "pl-14"))}
          {...rest}
        />
      </div>
      <div id={`${id}-help`} className="text-sm">
        <AnimatePresence mode="wait" initial={false}>
          {error ? (
            <motion.p key={error} role="alert" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="font-medium text-danger">
              {error}
            </motion.p>
          ) : hint ? (
            <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="text-ink-soft">
              {hint}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
