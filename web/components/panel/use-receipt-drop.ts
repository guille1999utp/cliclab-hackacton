"use client";

import { useMotionValue } from "motion/react";
import { useEffect, useEffectEvent, useState } from "react";
import { isReceiptFile } from "@/lib/receipt-file";
import type { DropState } from "./drop-stage";

/** Lo que se sabe del archivo antes de soltarlo: cuántos son y de qué tipo. Sin tipo, se acepta (HEIC). */
function peek(e: DragEvent) {
  const items = [...(e.dataTransfer?.items ?? [])].filter((i) => i.kind === "file");
  const good = items.filter((i) => !i.type || i.type.startsWith("image/") || i.type === "application/pdf");
  return { count: Math.max(1, good.length), wrong: items.length > 0 && !good.length };
}

/** Soltar o pegar comprobantes en cualquier parte de la pantalla. Lo pinta `DropStage`. */
export function useReceiptDrop(add: (files: File[]) => void) {
  const [drop, setDrop] = useState<DropState | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const onFiles = useEffectEvent(add);
  useEffect(() => {
    // No se cuentan entradas y salidas: los navegadores no siempre las emparejan. Mientras el
    // archivo esté encima llega `dragover` sin parar, así que el silencio es que ya se fue.
    let active = false;
    let silence: ReturnType<typeof setTimeout> | undefined;
    const carriesFiles = (e: DragEvent) => Boolean(e.dataTransfer?.types.includes("Files"));
    const close = () => {
      active = false;
      setDrop((d) => (d?.phase === "in" ? d : null));
    };
    const closeIn = (ms: number) => {
      clearTimeout(silence);
      silence = setTimeout(close, ms);
    };
    const over = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      closeIn(900);
      if (active) {
        x.set(e.clientX);
        y.set(e.clientY);
        return;
      }
      active = true;
      x.jump(e.clientX);
      y.jump(e.clientY);
      setDrop({ phase: "over", from: { x: e.clientX, y: e.clientY }, ...peek(e) });
    };
    const leave = (e: DragEvent) => {
      if (active && !e.relatedTarget) closeIn(200);
    };
    const drop = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      clearTimeout(silence);
      active = false;
      const files = [...e.dataTransfer!.files];
      const good = files.filter(isReceiptFile).length;
      const from = { x: e.clientX, y: e.clientY };
      setDrop((d) => (good ? { from, ...d, phase: "in", wrong: false, count: good } : null));
      onFiles(files);
    };
    const paste = (e: ClipboardEvent) => {
      const images = [...(e.clipboardData?.files ?? [])].filter(isReceiptFile);
      if (images.length) onFiles(images);
    };
    window.addEventListener("dragenter", over);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      clearTimeout(silence);
      window.removeEventListener("dragenter", over);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, [x, y]);

  return { drop, clear: () => setDrop(null), x, y };
}
