"use client";

import { ArrowUp02Icon, Delete02Icon, StopIcon } from "@hugeicons/core-free-icons";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { MAX_SECONDS } from "./use-recorder";

const BAR = 3;
const STEP = 6;
/** Cada cuánto entra una barra nueva por la derecha. */
const EVERY_MS = 70;

/**
 * Reemplaza la caja mientras se graba: a la izquierda se descarta, en el centro va la
 * onda, y a la derecha se pasa a texto o se manda de una vez.
 */
export function VoiceBar({ level, mute, working, onCancel, onText, onSend }: { level: () => number; mute: () => string | null; working: "text" | "send" | null; onCancel: () => void; onText: () => void; onSend: () => void }) {
  const [seconds, setSeconds] = useState(0);
  const [silent, setSilent] = useState<string | null>(null);
  const actions = useRef({ onCancel, onText, onSend });
  useEffect(() => {
    actions.current = { onCancel, onText, onSend };
  });

  useEffect(() => {
    if (working) return;
    const started = Date.now();
    const id = setInterval(() => {
      const now = Math.floor((Date.now() - started) / 1000);
      setSeconds(now);
      setSilent(mute());
      if (now >= MAX_SECONDS) actions.current.onText();
    }, 250);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Enter") return;
      // Con el foco en un botón, Enter es de ese botón.
      if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (e.key === "Escape") actions.current.onCancel();
      else actions.current.onSend();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [working, mute]);
  const note = working ? "Pasando a texto…" : silent ? `No te oigo por ${silent}` : null;

  return (
    <motion.div role="group" aria-label="Nota de voz" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="flex items-center gap-1.5">
      <button type="button" onClick={onCancel} aria-label="Descartar la nota de voz" title="Descartar" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-danger/10 text-danger transition-[background-color,transform] hover:bg-danger/16 active:scale-95">
        <Icon icon={Delete02Icon} />
      </button>
      <div className="relative h-11 min-w-0 flex-1">
        <Wave level={level} paused={Boolean(working)} dim={Boolean(note)} />
        <p role="status" className={cn("absolute inset-0 flex items-center justify-center px-2 text-center text-sm leading-tight transition-opacity duration-300 sm:text-base", note ? "opacity-100" : "opacity-0", working && "animate-shimmer")}>{note}</p>
      </div>
      <span className="min-w-10 text-center text-sm text-ink-soft tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
      <button type="button" disabled={Boolean(working)} onClick={onText} aria-label="Detener y pasar a texto" title="Detener y pasar a texto" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink/6 transition-[background-color,transform,opacity] hover:bg-ink/10 active:scale-95 disabled:opacity-35">
        <Icon icon={StopIcon} className="size-4.5" />
      </button>
      <button type="button" autoFocus disabled={Boolean(working)} onClick={onSend} aria-label="Enviar la nota de voz" title="Enviar" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink text-white transition-[transform,opacity] active:scale-95 disabled:opacity-35">
        <Icon icon={ArrowUp02Icon} strokeWidth={2.2} />
      </button>
    </motion.div>
  );
}

/** La voz entra por la derecha y corre hacia la izquierda, donde se desvanece. */
function Wave({ level, paused, dim }: { level: () => number; paused: boolean; dim: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || paused) return;
    const color = getComputedStyle(el).color;
    const bars: number[] = [];
    let live = 0;
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const ratio = window.devicePixelRatio || 1;
      const { clientWidth: w, clientHeight: h } = el;
      if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
        el.width = Math.round(w * ratio);
        el.height = Math.round(h * ratio);
      }
      live += (level() - live) * 0.35;
      while (now - last >= EVERY_MS) {
        bars.unshift(live);
        last += EVERY_MS;
      }
      bars.length = Math.min(bars.length, Math.ceil(w / STEP) + 2);
      const slide = ((now - last) / EVERY_MS) * STEP;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      for (let x = w - BAR - slide, i = 0; x > -BAR; x -= STEP, i++) {
        const value = bars[i] ?? 0;
        // La que está entrando crece con la voz; las demás quedan como se oyeron.
        const size = Math.max(BAR, value * (h - 6));
        ctx.globalAlpha = Math.min(1, x / (w * 0.22)) * (bars[i] === undefined ? 0.22 : 1);
        ctx.beginPath();
        ctx.roundRect(x, (h - size) / 2, BAR, size, BAR / 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [level, paused]);
  return <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full text-indigo transition-opacity duration-300", dim && "opacity-15")} />;
}
