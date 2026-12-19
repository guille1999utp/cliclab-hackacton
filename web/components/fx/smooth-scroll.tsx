"use client";

import { useEffect } from "react";

const MOUSE = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/**
 * Scroll con inercia, solo con mouse. El celular ya trae la suya y es mejor.
 * Con un diálogo abierto no se mete: ahí manda el bloqueo del modal.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (!window.matchMedia(MOUSE).matches) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)), anchors: true, autoRaf: true, prevent: () => Boolean(document.querySelector('[role="dialog"]')) });
      stop = () => lenis.destroy();
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
  return null;
}
