"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/cn";

const Grainient = dynamic(() => import("./grainient"), { ssr: false });

/** `brand` para la portada y el login; `soft`, más claro, para el registro. Los dos dejan leer tinta en cualquier punto. */
const TONES = {
  brand: { colors: ["#bab3f7", "#d3cdfb", "#e8e1f1", "#fbe6d8", "#f3efeb"], css: "bg-[linear-gradient(135deg,#f3efeb_8%,#fbe6d8_32%,#e8e1f1_56%,#d3cdfb_78%,#bab3f7)]" },
  soft: { colors: ["#dcd7fb", "#e3f3f3", "#f3efeb", "#fbeadf", "#f5f7e6"], css: "bg-[linear-gradient(190deg,#f5f7e6,#fbeadf_35%,#f3efeb_60%,#dcd7fb)]" },
};

/**
 * El degradado con grano de la marca. Mientras carga el WebGL (o si el equipo
 * no lo tiene) se ve el mismo degradado en CSS.
 */
export function Backdrop({ className, angle = 315, tone = "brand" }: { className?: string; angle?: number; tone?: keyof typeof TONES }) {
  return (
    <div aria-hidden className={cn("absolute inset-0 overflow-hidden", TONES[tone].css, className)}>
      <Grainient colors={TONES[tone].colors} angle={angle} speed={0.4} flow={0.5} softness={1} silk={0.12} grainAmount={0.055} intro={false} />
    </div>
  );
}
