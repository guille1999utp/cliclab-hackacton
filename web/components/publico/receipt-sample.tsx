import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

/** Comprobante de ejemplo. Datos inventados: no es de ningún banco ni de nadie. */
export function ReceiptSample({ className, marked = false }: { className?: string; marked?: boolean }) {
  const row = (label: string, value: string, n: number) => (
    <div className="relative border-b border-dashed border-ink/15 py-3 last:border-0">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums">{value}</dd>
      {marked ? <Mark n={n} /> : null}
    </div>
  );
  return (
    <figure className={cn("w-full max-w-72 rounded-[1.75rem] bg-card p-6 text-ink shadow-raised", className)}>
      <div className="relative flex flex-col items-center text-center">
        <span className="grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
          <Icon icon={CheckmarkCircle02Icon} draw className="size-8" />
        </span>
        <p className="mt-3 text-sm text-ink-soft">Transferencia exitosa</p>
        {marked ? <Mark n={1} /> : null}
      </div>
      <p className="relative mt-1 text-center font-display text-4xl font-semibold tracking-tight tabular-nums">
        $38.500
        {marked ? <Mark n={2} /> : null}
      </p>
      <dl className="mt-4 text-sm">
        {row("Para", "Tienda La Esquina", 0)}
        {row("Fecha y hora", "19 dic 2026, 10:42 a. m.", 3)}
        {row("Comprobante", "M4471902", 4)}
      </dl>
    </figure>
  );
}

const Mark = ({ n }: { n: number }) =>
  n ? <span className="absolute top-1/2 -right-9 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-ink text-sm font-semibold text-lime tabular-nums">{n}</span> : null;
