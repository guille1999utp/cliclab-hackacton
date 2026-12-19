import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Marco de todo lo que el asistente muestra además del texto. */
export function ArtifactCard({ title, note, action, children, flush = false }: { title?: string; note?: string; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-3xl bg-card">
      {title ? (
        <header className={cn("flex items-start justify-between gap-3 px-4 pt-4 sm:px-5", flush ? "pb-3" : "pb-4")}>
          <div className="min-w-0">
            <h3 className="font-display text-lg leading-tight font-semibold tracking-tight first-letter:uppercase">{title}</h3>
            {note ? <p className="mt-0.5 text-sm text-ink-soft first-letter:uppercase">{note}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      <div className={cn(!flush && "px-4 pb-4 sm:px-5", !flush && !title && "pt-4")}>{children}</div>
    </section>
  );
}
