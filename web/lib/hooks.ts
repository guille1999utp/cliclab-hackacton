"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Media query sin efectos. En el servidor es `false`: no dependas de esto para la estructura base. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Reloj que se mueve solo, para «hace 3 min» y cuentas regresivas. */
export function useNow(everyMs = 10_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

/** El valor, cuando lleva un momento quieto. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

/**
 * Filtros en la URL: se comparten, se recargan y se vuelve atrás. `push` deja
 * una entrada en el historial (abrir un detalle); sin él, reemplaza (filtrar).
 */
export function useUrlState() {
  const params = useSearchParams();
  const pathname = usePathname();
  const set = useCallback(
    (patch: Record<string, string | null>, push = false) => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const url = next.size ? `${pathname}?${next}` : pathname;
      window.history[push ? "pushState" : "replaceState"](null, "", url);
    },
    [pathname],
  );
  return { get: (key: string) => params.get(key), set };
}

const SIDEBAR_KEY = "sientro:barra";
const sidebarListeners = new Set<() => void>();

/** Barra lateral contraída, recordada en este navegador. */
export function useSidebar() {
  const collapsed = useSyncExternalStore(
    (cb) => {
      sidebarListeners.add(cb);
      return () => sidebarListeners.delete(cb);
    },
    () => localStorage.getItem(SIDEBAR_KEY) === "1",
    () => false,
  );
  const toggle = () => {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "0" : "1");
    sidebarListeners.forEach((l) => l());
  };
  return { collapsed, toggle };
}
