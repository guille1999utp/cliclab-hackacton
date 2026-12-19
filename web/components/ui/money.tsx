"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { formatCop } from "@/lib/format";

export function Money({ value, className }: { value: number; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{formatCop(value)}</span>;
}

/** Cuenta desde el valor anterior cuando cambia. La primera vez aparece quieto. */
export function CountUp({ value, money = false, className }: { value: number; money?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const write = (n: number) => {
      shown.current = n;
      node.textContent = money ? formatCop(n) : String(n);
    };
    if (reduce || shown.current === value) return write(value);
    const run = animate(shown.current, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1], onUpdate: (n) => write(Math.round(n)), onComplete: () => write(value) });
    return () => run.stop();
  }, [value, money, reduce]);

  return <span ref={ref} className={cn("tabular-nums", className)} suppressHydrationWarning />;
}
