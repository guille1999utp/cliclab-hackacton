"use client";

import { motion, useMotionValue, useScroll, useTransform } from "motion/react";
import { type PointerEvent, useEffect, useRef } from "react";

const MIN_THUMB = 56;

/**
 * La barra de scroll de la portada. La del navegador reserva un carril propio
 * donde nunca se ve el degradado; esta va encima de la página y es transparente.
 * Solo con mouse: en el celular se queda la del sistema. La nativa se esconde en
 * globals.css (`html:has([data-page-scrollbar])`); el teclado y la rueda siguen igual.
 */
export function PageScrollbar() {
  const track = useRef<HTMLDivElement>(null);
  /** Distancia entre el puntero y el borde de arriba del pulgar mientras se arrastra. */
  const grip = useRef(0);
  const size = useMotionValue(0);
  const travel = useMotionValue(0);
  const { scrollYProgress } = useScroll();
  const y = useTransform(() => scrollYProgress.get() * travel.get());

  useEffect(() => {
    const measure = () => {
      const view = window.innerHeight;
      const total = document.documentElement.scrollHeight;
      const rail = track.current?.clientHeight ?? view;
      const thumb = total - view > 4 ? Math.max(MIN_THUMB, (view / total) * rail) : 0;
      size.set(thumb);
      travel.set(rail - thumb);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(document.documentElement);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [size, travel]);

  function moveTo(clientY: number) {
    const top = track.current?.getBoundingClientRect().top ?? 0;
    const progress = Math.min(1, Math.max(0, (clientY - top - grip.current) / (travel.get() || 1)));
    window.scrollTo({ top: progress * (document.documentElement.scrollHeight - window.innerHeight), behavior: "instant" });
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = event.clientY - (track.current?.getBoundingClientRect().top ?? 0) - y.get();
    const onThumb = at >= 0 && at <= size.get();
    grip.current = onThumb ? at : size.get() / 2;
    if (!onThumb) moveTo(event.clientY);
  }

  return (
    <div
      aria-hidden
      data-page-scrollbar
      onPointerDown={press}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && moveTo(event.clientY)}
      className="group/bar fixed inset-y-0 right-0 z-40 hidden w-4 touch-none py-1.5 select-none [@media(hover:hover)_and_(pointer:fine)]:block"
    >
      <div ref={track} className="relative h-full">
        <motion.div style={{ y, height: size }} className="absolute top-0 right-1 w-1.5 origin-right rounded-full bg-indigo/55 transition-[scale,background-color] duration-200 group-hover/bar:scale-x-[1.6] group-hover/bar:bg-indigo group-active/bar:scale-x-[1.6] group-active/bar:bg-indigo" />
      </div>
    </div>
  );
}
