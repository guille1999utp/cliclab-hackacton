import { Tick02Icon } from "@hugeicons/core-free-icons";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

interface ChipProps extends Omit<ComponentProps<"button">, "children"> {
  on: boolean;
  children: ReactNode;
}

/** Opción que se enciende y se apaga: bancos, fechas, montos. */
export function Chip({ on, className, children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        "inline-flex h-12 items-center gap-2.5 rounded-2xl px-4 text-[0.95rem] whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.96]",
        on ? "bg-ink text-white" : "bg-(--field-fill) ring-1 ring-(--field-line) hover:ring-ink/30",
        className,
      )}
      {...rest}
    >
      {children}
      {on ? <Icon icon={Tick02Icon} draw className="size-4 text-lime" strokeWidth={2.6} /> : null}
    </button>
  );
}
