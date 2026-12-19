"use client";

import { ArrowLeft01Icon, Cancel01Icon, HelpCircleIcon } from "@hugeicons/core-free-icons";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { TOURS } from "@/lib/tours";

/** Explica la pantalla donde estás, punto por punto, y sigue con las demás. */
export function TourButton() {
  const pathname = usePathname();
  const [start, setStart] = useState<number | null>(null);
  return (
    <>
      <Button variant="soft" onClick={() => setStart(Math.max(0, TOURS.findIndex((t) => pathname.startsWith(t.href))))} aria-label="Cómo funciona" title="Cómo funciona" className="w-11 px-0 lg:w-auto lg:px-4">
        <Icon icon={HelpCircleIcon} />
        <span className="hidden lg:inline">Cómo funciona</span>
      </Button>
      {start === null ? null : createPortal(<Tour start={start} onClose={() => setStart(null)} />, document.body)}
    </>
  );
}

const GAP = 16;
const PAD = 8;
/** Debajo del encabezado fijo. */
const TOP = 88;
/** Cuánto se espera a que aparezca lo que se va a iluminar (una pantalla que carga). */
const WAIT_MS = 2500;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const isFixed = (el: HTMLElement) => getComputedStyle(el).position === "fixed";

/** El mismo punto puede estar dos veces, uno para cada tamaño de pantalla: sirve el que se ve. */
const findTarget = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"], #${name}`)].find((el) => el.getClientRects().length && el.offsetHeight > 0);

function Tour({ start, onClose }: { start: number; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [at, setAt] = useState({ module: start, step: 0 });
  const hole = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const shown = useRef<{ hole: Box; card: Box } | null>(null);

  const tour = TOURS[at.module]!;
  const step = tour.steps[at.step]!;
  const last = at.step === tour.steps.length - 1;
  const following = TOURS[at.module + 1];
  const here = pathname.startsWith(tour.href);

  const back = () => at.step > 0 && setAt({ ...at, step: at.step - 1 });
  const next = () => {
    if (!last) return setAt({ ...at, step: at.step + 1 });
    if (!following) return onClose();
    setAt({ module: at.module + 1, step: 0 });
  };

  useEffect(() => {
    if (!here) router.push(tour.href);
  }, [here, router, tour.href]);

  // Persigue lo iluminado en cada cuadro: la página se desplaza y sus datos llegan tarde.
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = performance.now();
    let before = began;
    let scrolled = false;
    let frame = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const cardEl = card.current;
      const holeEl = hole.current;
      if (!cardEl || !holeEl) return;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const size = { w: cardEl.offsetWidth, h: cardEl.offsetHeight };
      const el = here && step.target ? findTarget(step.target) : undefined;
      if (here && step.target && !el && now - began < WAIT_MS && shown.current) return;

      let target: Box = { x: vw / 2, y: vh / 2, w: 0, h: 0 };
      let place = { x: (vw - size.w) / 2, y: (vh - size.h) / 2 };
      if (el) {
        const r = el.getBoundingClientRect();
        if (!scrolled) {
          scrolled = true;
          // Se desplaza solo si lo iluminado y la tarjeta no caben juntos como está la página.
          const room = size.h + PAD + GAP * 2;
          const fits = r.top >= TOP && (r.bottom + room <= vh || (r.bottom <= vh && r.top >= room));
          if (!fits && !isFixed(el)) window.scrollBy({ top: r.top - TOP - PAD, behavior: calm ? "auto" : "smooth" });
        }
        const left = Math.max(PAD, r.left - PAD);
        const top = Math.max(PAD, r.top - PAD);
        const height = Math.min(r.bottom + PAD, vh - PAD) - top;
        target = { x: left, y: top, w: Math.min(r.right + PAD, vw - PAD) - left, h: Math.max(0, Math.min(height, vh - TOP - size.h - GAP * 2)) };
        const below = target.y + target.h + GAP;
        const above = target.y - GAP - size.h;
        place = {
          x: Math.min(Math.max(GAP, target.x), vw - size.w - GAP),
          y: below + size.h + GAP <= vh ? below : above >= GAP ? above : vh - size.h - GAP,
        };
        // Pegada abajo, la tarjeta nunca tapa lo iluminado: se ilumina hasta donde ella empieza.
        if (place.y < target.y + target.h && place.y > target.y) target.h = Math.max(0, place.y - GAP - target.y);
      }

      const to = { hole: target, card: { ...place, ...size } };
      const from = shown.current ?? to;
      const k = calm || !shown.current ? 1 : 1 - Math.exp(-(now - before) / 90);
      before = now;
      const mix = (a: Box, b: Box): Box => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });
      const box = mix(from.hole, to.hole);
      const cardBox = mix(from.card, to.card);
      shown.current = { hole: box, card: cardBox };
      holeEl.style.transform = `translate(${box.x}px, ${box.y}px)`;
      holeEl.style.width = `${box.w}px`;
      holeEl.style.height = `${box.h}px`;
      cardEl.style.transform = `translate(${cardBox.x}px, ${cardBox.y}px)`;
      cardEl.style.visibility = "visible";
    };
    frame = requestAnimationFrame(draw);
    card.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(frame);
  }, [here, step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="fixed inset-0 z-[170] animate-fade overflow-hidden">
      <div ref={hole} aria-hidden className="absolute top-0 left-0 rounded-3xl shadow-[0_0_0_200vmax_rgb(30_30_30/0.6)]" />
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby="guia-titulo" aria-describedby="guia-texto" tabIndex={-1} className="invisible absolute top-0 left-0 w-[min(23rem,calc(100vw-2rem))] rounded-panel bg-card p-5 shadow-raised">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-soft tabular-nums">
            {tour.label}, {at.step + 1} de {tour.steps.length}
          </p>
          <button type="button" onClick={onClose} aria-label="Cerrar la guía" className="-mt-2 -mr-2 grid size-11 place-items-center rounded-full text-ink-soft transition-colors hover:bg-ink/6 hover:text-ink">
            <Icon icon={Cancel01Icon} />
          </button>
        </div>
        <div key={`${at.module}-${at.step}`} aria-live="polite" className="animate-fade">
          <h2 id="guia-titulo" className="font-display text-2xl leading-tight font-semibold tracking-tight">
            {step.title}
          </h2>
          <p id="guia-texto" className="mt-2 text-pretty text-ink-soft">
            {step.text}
          </p>
        </div>
        <div className="mt-5 flex gap-2">
          {at.step > 0 ? (
            <Button variant="soft" onClick={back} aria-label="Volver" className="w-11 px-0">
              <Icon icon={ArrowLeft01Icon} />
            </Button>
          ) : null}
          <Button onClick={next} className="min-w-0 flex-1 px-3 max-[22rem]:text-sm">
            {!last ? "Siguiente" : following ? `Seguir con ${following.label}` : "Terminar"}
          </Button>
        </div>
      </div>
    </div>
  );
}
