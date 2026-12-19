import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

/** Cada palabra llega desenfocada y se enfoca en orden. CSS puro: sale pintado desde el servidor. */
export function BlurText({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <span className={className}>
      {text.split(" ").map((word, i) => (
        <span key={i}>
          {i > 0 ? " " : null}
          <span className={cn("inline-block animate-rise")} style={{ animationDelay: `${delay + i * 80}ms` } as CSSProperties}>
            {word}
          </span>
        </span>
      ))}
    </span>
  );
}
