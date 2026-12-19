import { createElement, type CSSProperties } from "react";
import type { IconSvgElement } from "@hugeicons/react";
import { cn } from "@/lib/cn";

interface IconProps {
  icon: IconSvgElement;
  className?: string;
  strokeWidth?: number;
  /** Se traza al aparecer. Además, todos se trazan al pasar por su `group`. */
  draw?: boolean;
}

/** Ícono de Hugeicons cuyos trazos se dibujan solos, en CSS puro. */
export function Icon({ icon, className, strokeWidth = 1.8, draw = false }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("icon-live size-5 shrink-0", draw && "icon-in", className)}>
      {icon.map(([tag, { key, ...attrs }], i) =>
        createElement(tag, {
          ...attrs,
          key: key ?? i,
          strokeWidth,
          pathLength: 1,
          className: "icon-stroke",
          style: { "--i": i } as CSSProperties,
        }),
      )}
    </svg>
  );
}
