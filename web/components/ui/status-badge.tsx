import type { IconSvgElement } from "@hugeicons/react";
import { ArrowDataTransferHorizontalIcon, BankIcon, CheckmarkCircle02Icon, Clock01Icon, Copy01Icon, HelpCircleIcon, ImageNotFound01Icon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/cn";
import type { PaymentOrigin, PaymentStatus, SuspiciousKind } from "@/lib/types";
import { Icon } from "./icon";

interface Look {
  label: string;
  icon: IconSvgElement;
  badge: string;
  /** Degradado suave del encabezado del detalle. */
  wash: string;
}

const GREEN = { badge: "bg-emerald-100 text-emerald-900", wash: "from-emerald-200" };
const AMBER = { badge: "bg-amber-100 text-amber-900", wash: "from-amber-200" };
const GRAY = { badge: "bg-zinc-200 text-zinc-800", wash: "from-zinc-300" };
const ROSE = { badge: "bg-rose-100 text-rose-900", wash: "from-rose-200" };

/** Mismo vocabulario que el bot (guias/PLAN.md §8). */
export function paymentLook(status: PaymentStatus, origin: PaymentOrigin): Look {
  if (status === "VERIFIED") return { label: "Verificado", icon: CheckmarkCircle02Icon, ...GREEN };
  if (status === "NOT_FOUND") return { label: "No encontrado", icon: HelpCircleIcon, ...GRAY };
  return origin === "BANK" ? { label: "Sin comprobante", icon: BankIcon, ...AMBER } : { label: "Esperando al banco", icon: Clock01Icon, ...AMBER };
}

export const ATTEMPT_LOOK: Record<SuspiciousKind, Look> = {
  DUPLICATE: { label: "Duplicado", icon: Copy01Icon, ...ROSE },
  WRONG_DESTINATION: { label: "Otra cuenta", icon: ArrowDataTransferHorizontalIcon, ...ROSE },
  TAMPERED: { label: "Posible edición", icon: ImageNotFound01Icon, ...ROSE },
  NOT_FOUND: { label: "No encontrado", icon: HelpCircleIcon, ...GRAY },
};

export function LookBadge({ look, className, draw }: { look: Look; className?: string; draw?: boolean }) {
  return (
    <span className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full pr-3 pl-2 text-[0.8125rem] font-medium whitespace-nowrap", look.badge, className)}>
      <Icon icon={look.icon} draw={draw} className="size-4" strokeWidth={2} />
      {look.label}
    </span>
  );
}

export const StatusBadge = ({ status, origin, ...rest }: { status: PaymentStatus; origin: PaymentOrigin; className?: string; draw?: boolean }) => (
  <LookBadge look={paymentLook(status, origin)} {...rest} />
);
