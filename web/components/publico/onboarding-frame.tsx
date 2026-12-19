"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Backdrop } from "@/components/fx/backdrop";
import { Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { LeaveOnboarding } from "./leave-onboarding";

const TOTAL = 5;

/** El marco del registro: fondo, logo, avance y salida. El último paso ya tiene el negocio creado. */
export function OnboardingFrame({ index = 0, children }: { index?: number; children: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-clip">
      <Backdrop tone="soft" angle={40 + index * 55} className="-z-10" />
      <header className="flex items-center gap-2 px-5 pt-5 sm:gap-6 sm:px-8 sm:pt-6">
        <Logo />
        {/* En el celular no caben cinco rayas y la salida: queda solo el paso en el que va. */}
        <p aria-hidden className="ml-auto flex h-11 items-center rounded-2xl bg-ink/6 px-4 text-sm font-medium tabular-nums sm:hidden">
          {index + 1} de {TOTAL}
        </p>
        <ol aria-hidden className="ml-auto hidden gap-1.5 sm:flex">
          {Array.from({ length: TOTAL }, (_, i) => (
            <li key={i} className="h-1.5 w-10 overflow-hidden rounded-full bg-ink/15">
              <motion.span initial={false} animate={{ scaleX: i <= index ? 1 : 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="block h-full origin-left rounded-full bg-ink" />
            </li>
          ))}
        </ol>
        <p className="sr-only">Paso {index + 1} de {TOTAL}</p>
        <LeaveOnboarding saved={index === TOTAL - 1} />
      </header>
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 pt-8 sm:px-8 sm:py-10">{children}</div>
    </main>
  );
}

/** Cada paso: en el celular la pregunta va centrada y los botones, pegados abajo. */
export const stepClass = "flex flex-1 flex-col sm:block sm:flex-none";
export const StepBody = ({ children }: { children: ReactNode }) => <div className="my-auto pb-6 sm:my-0 sm:pb-0">{children}</div>;
/** El velo desenfoca lo que pasa por detrás cuando el paso es más largo que la pantalla. */
export const StepActions = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div
    className={cn(
      "sticky bottom-0 isolate -mx-5 flex gap-2 px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:p-0",
      "before:absolute before:inset-0 before:-z-10 before:bg-paper/55 before:backdrop-blur-lg before:[mask-image:linear-gradient(to_top,black_65%,transparent)] sm:before:hidden",
      className,
    )}
  >
    {children}
  </div>
);

/** La primera pregunta, con sus mismas medidas. */
export const OnboardingSkeleton = () => (
  <div role="status" className={stepClass}>
    <span className="sr-only">Cargando</span>
    <StepBody>
      <Skeleton className="size-14 rounded-[1.25rem]" />
      <Skeleton className="mt-6 h-[clamp(2.25rem,6vw,3.75rem)] w-4/5 rounded-2xl" />
      <Skeleton className="mt-4 h-7 w-3/5" />
      <Skeleton className="mt-8 h-16 rounded-[1.25rem]" />
    </StepBody>
    <StepActions className="sm:mt-[3.125rem]">
      <Skeleton className="h-14 flex-1 rounded-2xl sm:w-40 sm:flex-none" />
    </StepActions>
  </div>
);
