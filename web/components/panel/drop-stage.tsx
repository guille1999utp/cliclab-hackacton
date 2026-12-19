"use client";

import { animate, motion, useMotionTemplate, useReducedMotion, useSpring, useTransform, useVelocity, type MotionValue } from "motion/react";
import { useEffect, useEffectEvent } from "react";
import { cn } from "@/lib/cn";

export interface DropState {
  phase: "over" | "in";
  count: number;
  /** Lo que viene no es una imagen ni un PDF. */
  wrong: boolean;
  /** Por dónde entró el archivo: de ahí se abre el telón. */
  from: { x: number; y: number };
}

/** Altura de la ranura, en partes de la pantalla. */
const SLOT = 0.64;
const EXPO = [0.16, 1, 0.3, 1] as const;
const SPARKS = Array.from({ length: 14 }, (_, i) => ({ angle: Math.PI * (1.06 + (0.88 * i) / 13), reach: 150 + ((i * 67) % 110), size: 8 + ((i * 5) % 11) }));

/**
 * El logo en grande: el comprobante persigue el cursor, la ranura se abre al
 * acercarse y, al soltarlo, se lo traga y sale el sol.
 */
export function DropStage({ state, x, y, onDone }: { state: DropState; x: MotionValue<number>; y: MotionValue<number>; onDone: () => void }) {
  const still = useReducedMotion();
  const { phase, count, wrong, from } = state;
  const dropped = phase === "in";

  const px = useSpring(x, { stiffness: 210, damping: 22, mass: 0.7 });
  const py = useSpring(y, { stiffness: 210, damping: 22, mass: 0.7 });
  const tilt = useSpring(useTransform(useVelocity(px), [-1600, 1600], [-24, 24]), { stiffness: 180, damping: 16 });
  // 0 lejos, 1 encima de la ranura.
  const near = useSpring(
    useTransform([x, y], ([cx, cy]: number[]) => {
      const gap = Math.hypot(cx! - window.innerWidth / 2, (cy! - window.innerHeight * SLOT) * 1.3);
      return Math.max(0, 1 - gap / (window.innerHeight * 0.75));
    }),
    { stiffness: 140, damping: 18 },
  );
  const sunY = useTransform(near, [0, 1], ["72%", "34%"]);
  const slotScale = useTransform(near, [0, 1], [0.72, 1.1]);
  const glow = useTransform(near, [0, 1], [0.12, 0.5]);
  const halo = useMotionTemplate`radial-gradient(60vh 46vh at 50% ${SLOT * 100}%, rgb(191 184 255 / ${glow}), transparent)`;

  const finish = useEffectEvent(onDone);
  useEffect(() => {
    if (!dropped) return;
    const id = setTimeout(finish, still ? 250 : 1000);
    return () => clearTimeout(id);
  }, [dropped, still]);

  const at = `${from.x}px ${from.y}px`;
  const slotAt = `50vw ${SLOT * 100}vh`;
  const title = wrong ? "Ese archivo no lo leemos" : count > 1 ? `Suelta los ${count} comprobantes` : "Suelta el comprobante";
  return (
    <motion.div
      data-drop={phase}
      initial={still ? { opacity: 0 } : { clipPath: `circle(0px at ${at})` }}
      animate={still ? { opacity: 1 } : { clipPath: `circle(150vmax at ${at})` }}
      exit={still ? { opacity: 0 } : { clipPath: `circle(0px at ${dropped ? slotAt : at})` }}
      transition={{ duration: 0.6, ease: EXPO }}
      className="pointer-events-none fixed inset-0 z-[180] overflow-hidden bg-indigo text-white"
    >
      <motion.div aria-hidden style={{ background: halo }} className="absolute inset-0" />

      {/* Lo que queda encima de la ranura: ondas y sol, cortados por el horizonte. */}
      <div aria-hidden className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: `${SLOT * 100}%` }}>
        {still ? null : [0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${i * -1.1}s` }} className="absolute -bottom-[45vh] left-1/2 size-[90vh] -translate-x-1/2 animate-horizon rounded-full border-2 border-lilac/45" />)}
        <motion.div style={{ y: sunY }} className="absolute -bottom-[10vh] left-1/2 -ml-[17vh] size-[34vh]">
          <motion.div animate={dropped ? { y: "-46%", scale: 1.22 } : { y: "0%", scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 15, delay: dropped && !still ? 0.46 : 0 }} className={cn("size-full rounded-full transition-colors duration-300", wrong ? "bg-violet" : "bg-lime")} />
        </motion.div>
      </div>

      <motion.div aria-hidden style={{ top: `${SLOT * 100}%`, scaleX: still ? 1 : slotScale }} className="absolute left-1/2 -ml-[min(15rem,40vw)] h-4 w-[min(30rem,80vw)]">
        <motion.div animate={dropped && !still ? { scaleY: [1, 1, 2.1, 0.8, 1], scaleX: [1, 1, 0.94, 1.04, 1] } : { scaleY: 1 }} transition={{ duration: 0.8, times: [0, 0.4, 0.58, 0.78, 1] }} className="size-full rounded-full bg-paper" />
      </motion.div>

      {dropped && !still
        ? SPARKS.map((s, i) => (
            <motion.span
              key={i}
              aria-hidden
              initial={{ x: 0, y: 0, scale: 0 }}
              animate={{ x: Math.cos(s.angle) * s.reach * 1.5, y: Math.sin(s.angle) * s.reach, scale: [0, 1, 0] }}
              transition={{ duration: 0.75, delay: 0.46, ease: EXPO }}
              style={{ top: `${SLOT * 100}%`, width: s.size, height: s.size }}
              className={cn("absolute left-1/2 rounded-full", i % 3 ? "bg-lime" : "bg-peach")}
            />
          ))
        : null}

      <div className="absolute inset-x-0 px-6 text-center" style={{ top: `calc(${SLOT * 100}% + min(3.5rem, 6vh))` }}>
        <p role="status" className="font-display text-4xl leading-[1.05] font-bold tracking-[-0.045em] text-balance sm:text-6xl">{dropped ? "Ya lo tenemos" : title}</p>
        <p className="mt-3 text-lg text-white/80">{wrong ? "Tráelo en JPG, PNG, WebP, HEIC o PDF." : "Te decimos si cruza con un pago."}</p>
      </div>

      {still || wrong ? null : <FlyingReceipt x={px} y={py} tilt={tilt} count={count} dropped={dropped} />}
    </motion.div>
  );
}

function FlyingReceipt({ x, y, tilt, count, dropped }: { x: MotionValue<number>; y: MotionValue<number>; tilt: MotionValue<number>; count: number; dropped: boolean }) {
  // Al soltar, la ranura manda: primero se centra encima y luego baja, tapado por el corte.
  const pull = useSpring(0, { stiffness: 260, damping: 26 });
  const left = useTransform([x, pull], ([cx, p]: number[]) => cx! + (window.innerWidth / 2 - cx!) * p!);
  const hover = useTransform([y, pull], ([cy, p]: number[]) => cy! + (window.innerHeight * SLOT - 150 - cy!) * p!);
  const rotate = useTransform([tilt, pull], ([t, p]: number[]) => t! * (1 - p!));
  const cut = useTransform(pull, (p) => (p > 0.6 ? `inset(0px 0px ${(1 - SLOT) * 100}% 0px)` : "inset(0px 0px 0% 0px)"));
  useEffect(() => {
    if (dropped) return animate(pull, 1, { type: "spring", stiffness: 260, damping: 26 }).stop;
  }, [dropped, pull]);

  return (
    <motion.div aria-hidden style={{ clipPath: cut }} className="absolute inset-0">
      <motion.div style={{ x: left, y: hover, rotate }} className="absolute top-0 left-0">
        <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={dropped ? { y: 330, scale: 1, opacity: 1 } : { y: 0, scale: 1, opacity: 1 }} transition={dropped ? { duration: 0.34, delay: 0.2, ease: [0.6, 0, 0.9, 0.4] } : { type: "spring", stiffness: 240, damping: 18, delay: 0.08 }} className="relative -mt-34 -ml-24 h-68 w-48">
          {Array.from({ length: Math.min(count, 3) }, (_, i) => (
            <Paper key={i} className="absolute inset-0 transition-transform" style={{ transform: `rotate(${i * 7}deg) translate(${i * 10}px, ${i * -4}px)`, zIndex: -i, opacity: 1 - i * 0.14 }} />
          ))}
          {count > 1 ? <span className="absolute -top-4 -right-4 grid size-12 place-items-center rounded-full bg-lime font-display text-xl font-bold text-ink">{count}</span> : null}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/** Un comprobante cualquiera, con su borde de tirilla. */
function Paper({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 192 272" className={cn("size-full drop-shadow-[0_18px_30px_rgb(20_12_70/0.35)]", className)} style={style}>
      <path d="M0 22A22 22 0 0 1 22 0h148a22 22 0 0 1 22 22v236l-16 12l-16 -12l-16 12l-16 -12l-16 12l-16 -12l-16 12l-16 -12l-16 12l-16 -12l-16 12l-16 -12z" fill="#fff" />
      <circle cx="96" cy="58" r="25" fill="var(--color-lime)" />
      <path d="m85 59 8 8 15-17" fill="none" stroke="var(--color-ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <text x="96" y="130" textAnchor="middle" fontSize="36" fontWeight="700" fill="var(--color-ink)" style={{ fontFamily: "var(--font-display)" }}>$38.500</text>
      <rect x="28" y="158" width="60" height="9" rx="4.5" fill="#e2dbd3" />
      <rect x="112" y="158" width="52" height="9" rx="4.5" fill="var(--color-lilac)" />
      <rect x="28" y="182" width="44" height="9" rx="4.5" fill="#e2dbd3" />
      <rect x="96" y="182" width="68" height="9" rx="4.5" fill="var(--color-lilac)" />
      <rect x="28" y="206" width="70" height="9" rx="4.5" fill="#e2dbd3" />
      <rect x="124" y="206" width="40" height="9" rx="4.5" fill="var(--color-lilac)" />
    </svg>
  );
}
