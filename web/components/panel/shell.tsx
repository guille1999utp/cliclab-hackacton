"use client";

import { Logout03Icon, SidebarLeftIcon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { OnboardingFrame, OnboardingSkeleton } from "@/components/publico/onboarding-frame";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { LoadError, Skeleton } from "@/components/ui/states";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { rememberBusiness } from "@/lib/entry";
import { bogotaDay, firstName, formatLongDay } from "@/lib/format";
import { useSidebar } from "@/lib/hooks";
import { useDashboard, useMe } from "@/lib/queries";
import type { Me } from "@/lib/types";
import { useSignOut } from "@/lib/use-sign-out";
import { LiveMoney } from "./live-money";
import { NAV, type NavItem } from "./nav";
import { SoundButton } from "./sound-button";
import { TourButton } from "./tour";

/**
 * Barra lateral en escritorio, barra de abajo en el celular, y la guarda de sesión.
 * `known`: este navegador ya vio un negocio en la cuenta. Sin eso, y hasta que el
 * API lo confirme, se ve el esqueleto del registro y nunca el panel.
 */
export function PanelShell({ known, children }: { known: boolean; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const { collapsed, toggle } = useSidebar();
  const current = NAV.find((item) => pathname.startsWith(item.href));
  const home = current?.href === "/inicio";

  const unauthorized = me.error instanceof ApiError && me.error.status === 401;
  const noBusiness = me.data && !me.data.business;
  useEffect(() => {
    if (unauthorized) router.replace(`/entrar?volver=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    else if (noBusiness) router.replace("/bienvenida");
  }, [unauthorized, noBusiness, router]);
  useEffect(() => {
    if (me.data) rememberBusiness(Boolean(me.data.business));
  }, [me.data]);

  const ready = Boolean(me.data?.business) && !unauthorized;

  if (!ready && (noBusiness || !known)) {
    return <OnboardingFrame>{me.isError && !unauthorized && !me.data ? <LoadError onRetry={() => me.refetch()} /> : <OnboardingSkeleton />}</OnboardingFrame>;
  }

  return (
    <div className="min-h-dvh">
      {ready ? <LiveMoney /> : null}
      <aside className={cn("fixed inset-y-0 left-0 z-40 hidden flex-col gap-6 p-4 transition-[width] duration-300 ease-out-expo lg:flex", collapsed ? "w-20" : "w-64")}>
        <Link href="/inicio" aria-label="Ir al inicio" className={cn("flex h-12 items-center", collapsed ? "justify-center" : "px-2")}>
          {collapsed ? <LogoMark /> : <Logo />}
        </Link>
        <nav aria-label="Secciones" className="flex-1">
          <SideNav current={current} collapsed={collapsed} enabled={ready} />
        </nav>
        {me.data ? <AccountButton me={me.data} compact={collapsed} /> : <Skeleton className="h-14 rounded-2xl" />}
      </aside>

      <div className={cn("transition-[padding] duration-300 ease-out-expo", collapsed ? "lg:pl-20" : "lg:pl-64", current?.fill && "flex h-dvh flex-col")}>
        <header className="sticky top-0 z-30 bg-paper/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-[120rem] items-center gap-2 px-4 sm:gap-3 py-3 sm:px-6 lg:pr-6 lg:pl-3">
            <Button variant="soft" onClick={toggle} aria-label={collapsed ? "Expandir la barra lateral" : "Contraer la barra lateral"} className="hidden w-11 px-0 lg:inline-flex">
              <Icon icon={SidebarLeftIcon} />
            </Button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-[clamp(1.125rem,6.4vw,1.875rem)] leading-tight font-bold tracking-[-0.04em]">{!home ? current?.label : me.data ? `Hola, ${firstName(me.data.user.name || me.data.user.email)}` : <Skeleton className="h-8 w-40 max-w-full" />}</h1>
              <p className="hidden truncate text-sm text-ink-soft sm:block">{home && me.data ? `${me.data.business?.name}, ${formatLongDay()}` : current?.description}</p>
            </div>
            <TourButton />
            <SoundButton />
            <div className="lg:hidden">{me.data ? <AccountButton me={me.data} compact /> : <Skeleton className="size-11 rounded-full" />}</div>
          </div>
        </header>
        <main className={cn("mx-auto w-full max-w-[120rem] px-4 sm:px-6 lg:pr-6 lg:pl-3", current?.fill ? "min-h-0 flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-6" : "pt-2 pb-32 lg:pb-12")}>
          {me.isError && !unauthorized && !me.data ? <LoadError onRetry={() => me.refetch()} /> : ready ? children : <PageSkeleton />}
        </main>
      </div>

      <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5 px-1">
          {NAV.filter((item) => !item.desktopOnly).map((item) => {
            const active = item === current;
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("group flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors", active ? "text-ink" : "text-ink-soft")}>
                  <span className="relative grid h-7 w-12 place-items-center">
                    {active ? <motion.span layoutId="tab-activa" transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-lime" /> : null}
                    <Icon icon={item.icon} className="relative size-5.5" />
                    {item.href === "/sospechosos" && ready ? <SuspiciousCount className="absolute -top-1 -right-0.5" /> : null}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** Alto de cada opción (h-12) más el espacio entre ellas (gap-1). */
const SIDE_STEP = 52;
const SLIDE = { type: "spring", stiffness: 480, damping: 40 } as const;

/**
 * Dos fondos para todo el menú: el de la sección abierta y el del cursor. Ninguno se
 * apaga y se prende en otro lado; los dos se deslizan. El del cursor sale de la sección
 * abierta y vuelve a ella.
 */
function SideNav({ current, collapsed, enabled }: { current: NavItem | undefined; collapsed: boolean; enabled: boolean }) {
  const [hovered, setHovered] = useState<number | null>(null);
  /** Ancho de cada nombre, para que el globo se estire de uno a otro en vez de saltar. */
  const names = useRef<(HTMLSpanElement | null)[]>([]);
  const [width, setWidth] = useState(0);
  const active = current ? NAV.indexOf(current) : -1;
  const rest = Math.max(active, 0) * SIDE_STEP;
  const point = (i: number) => {
    setWidth(names.current[i]?.offsetWidth ?? 0);
    setHovered(i);
  };
  const pill = "pointer-events-none absolute inset-x-0 top-0 h-12 rounded-2xl";
  return (
    <ul className="relative grid gap-1" onPointerLeave={() => setHovered(null)}>
      <motion.li aria-hidden role="presentation" initial={false} animate={{ y: hovered === null ? rest : hovered * SIDE_STEP, opacity: hovered === null || hovered === active ? 0 : 1 }} transition={{ y: SLIDE, opacity: { duration: 0.2 } }} className={cn(pill, "bg-ink/5")} />
      <motion.li aria-hidden role="presentation" initial={false} animate={{ y: rest, opacity: active < 0 ? 0 : 1 }} transition={{ y: SLIDE, opacity: { duration: 0.2 } }} className={cn(pill, "bg-ink/8")} />
      {NAV.map((item, i) => (
        <li key={item.href} onPointerEnter={(e) => e.pointerType === "mouse" && point(i)} onFocus={(e) => e.target.matches(":focus-visible") && point(i)} onBlur={() => setHovered(null)}>
          <SideLink item={item} active={i === active} collapsed={collapsed} enabled={enabled} />
        </li>
      ))}
      {collapsed ? (
        <li aria-hidden role="presentation" className="pointer-events-none absolute top-0 left-full">
          <AnimatePresence>
            {hovered !== null ? (
              <motion.span
                key="nombre"
                initial={{ opacity: 0, x: 2, scale: 0.92, y: hovered * SIDE_STEP + 5, width }}
                animate={{ opacity: 1, x: 12, scale: 1, y: hovered * SIDE_STEP + 5, width }}
                exit={{ opacity: 0, x: 4, scale: 0.96, transition: { duration: 0.14 } }}
                transition={SLIDE}
                className="absolute top-0 left-0 block h-9.5 origin-left overflow-hidden rounded-xl bg-ink text-sm font-medium text-white shadow-raised"
              >
                {/* Los nombres van en fila vertical: al cambiar de sección rueda hasta el que toca. */}
                <motion.span initial={{ y: hovered * -38 }} animate={{ y: hovered * -38 }} transition={SLIDE} className="absolute top-0 left-0 block">
                  {NAV.map((item) => (
                    <span key={item.href} className="flex h-9.5 items-center px-3.5 whitespace-nowrap">{item.label}</span>
                  ))}
                </motion.span>
              </motion.span>
            ) : null}
          </AnimatePresence>
          <span className="invisible absolute top-0 left-0 text-sm font-medium">
            {NAV.map((item, i) => (
              <span key={item.href} ref={(el) => { names.current[i] = el; }} className="absolute px-3.5 whitespace-nowrap">{item.label}</span>
            ))}
          </span>
        </li>
      ) : null}
    </ul>
  );
}

function SideLink({ item, active, collapsed, enabled }: { item: NavItem; active: boolean; collapsed: boolean; enabled: boolean }) {
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} aria-label={item.label} className={cn("group relative flex h-12 items-center gap-3 rounded-2xl font-medium transition-colors", collapsed ? "justify-center" : "px-3.5", active ? "text-ink" : "text-ink-soft hover:text-ink")}>
      <Icon icon={item.icon} className="relative" />
      {collapsed ? null : <span className="relative flex-1 truncate">{item.label}</span>}
      {item.href === "/sospechosos" && enabled ? <SuspiciousCount className={collapsed ? "absolute top-1 right-1" : "relative"} /> : null}
    </Link>
  );
}

function SuspiciousCount({ className }: { className?: string }) {
  const { data } = useDashboard(bogotaDay());
  const count = data?.kpis.suspicious ?? 0;
  if (!count) return null;
  return (
    <span className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[0.6875rem] font-semibold text-white tabular-nums", className)}>
      {count}
      <span className="sr-only"> abiertos</span>
    </span>
  );
}

function AccountButton({ me, compact }: { me: Me; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const { busy, signOut } = useSignOut();
  const name = me.user.name || me.user.email;

  const avatar = <span className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo font-display text-lg font-semibold text-paper uppercase">{name[0]}</span>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Tu cuenta" className={cn("flex items-center gap-3 text-left transition-colors", compact ? "mx-auto rounded-full" : "w-full rounded-2xl p-1.5 hover:bg-ink/5")}>
        {avatar}
        {compact ? null : (
          <span className="min-w-0 text-sm">
            <span className="block truncate font-medium">{name}</span>
            <span className="block truncate text-ink-soft">{me.business?.name}</span>
          </span>
        )}
      </button>
      <Modal open={open} onOpenChange={setOpen} title="Tu cuenta" desktop="origin" size="slim">
        <div className="flex items-center gap-3">
          {avatar}
          <div className="min-w-0">
            <p className="truncate font-medium">{name}</p>
            <p className="truncate text-sm text-ink-soft">{me.user.email}</p>
          </div>
        </div>
        <Button variant="soft" loading={busy} onClick={signOut} className="mt-5 w-full">
          <Icon icon={Logout03Icon} /> Cerrar sesión
        </Button>
      </Modal>
    </>
  );
}

export const PageSkeleton = () => (
  <div className="grid gap-2.5 pt-2">
    <Skeleton className="h-40 rounded-panel" />
    <Skeleton className="h-72 rounded-panel" />
  </div>
);
