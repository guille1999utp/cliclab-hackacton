"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/cn";

const Grainient = dynamic(() => import("./grainient"), { ssr: false });

/** `brand` llega al índigo; `soft` se queda claro para poner texto encima en cualquier punto. */
const TONES = {
  brand: { colors: ["#4f3dd6", "#9c93e8", "#bfb8ff", "#ffddc4", "#f3efeb"], css: "bg-[linear-gradient(190deg,#f3efeb_8%,#ffddc4_34%,#bfb8ff_58%,#9c93e8_76%,#4f3dd6)]" },
  soft: { colors: ["#bfb8ff", "#d1f3f5", "#f3efeb", "#ffddc4", "#f7ffdc"], css: "bg-[linear-gradient(190deg,#f7ffdc,#ffddc4_35%,#f3efeb_60%,#bfb8ff)]" },
};

/**
 * El degradado con grano de la marca. Mientras carga el WebGL (o si el equipo
 * no lo tiene) se ve el mismo degradado en CSS.
 */
export function Backdrop({ className, angle = 315, tone = "brand" }: { className?: string; angle?: number; tone?: keyof typeof TONES }) {
  return (
    <div aria-hidden className={cn("absolute inset-0 overflow-hidden", TONES[tone].css, className)}>
      <Grainient colors={TONES[tone].colors} angle={angle} speed={0.55} flow={0.5} softness={1} silk={0.25} grainAmount={0.11} intro={false} />
    </div>
  );
}
