import type { ReactNode } from "react";
import type { IconSvgElement } from "@hugeicons/react";
import { WifiDisconnected01Icon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { Icon } from "./icon";

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-shimmer rounded-xl bg-ink/8", className)} />;

export function EmptyState({ icon, title, children, action }: { icon: IconSvgElement; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex animate-rise flex-col items-center px-6 py-14 text-center">
      <span className="grid size-16 place-items-center rounded-[1.25rem] bg-lime">
        <Icon icon={icon} draw className="size-7" />
      </span>
      <h3 className="mt-5 font-display text-2xl font-semibold tracking-tight">{title}</h3>
      {children ? <p className="mt-2 max-w-sm text-pretty text-ink-soft">{children}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export const LoadError = ({ onRetry }: { onRetry: () => void }) => (
  <EmptyState icon={WifiDisconnected01Icon} title="No pudimos cargar" action={<Button onClick={onRetry}>Intentar otra vez</Button>}>
    Revisa tu internet. Tus pagos siguen guardados.
  </EmptyState>
);
