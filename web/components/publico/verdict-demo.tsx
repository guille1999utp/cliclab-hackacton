"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { LookBadge, paymentLook } from "@/components/ui/status-badge";
import { ReceiptSample } from "./receipt-sample";

const STEPS = [
  { look: paymentLook("PENDING", "WHATSAPP"), text: "Le estamos preguntando a tu banco" },
  { look: paymentLook("VERIFIED", "WHATSAPP"), text: "Sí entró. Puedes entregar." },
];

/** Un comprobante y su veredicto, con las mismas insignias del panel. Cuenta el producto en un gesto. */
export function VerdictDemo() {
  const [step, setStep] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const id = setTimeout(() => setStep(1), reduce ? 0 : 2600);
    return () => clearTimeout(id);
  }, [reduce]);
  const { look, text } = STEPS[step]!;

  return (
    <div className="relative mx-auto w-fit pb-16">
      <div className="animate-rise [animation-delay:350ms]">
        <ReceiptSample className="rotate-[-4deg]" />
      </div>
      <div className="absolute -right-4 -bottom-1 w-64 animate-rise rounded-[1.5rem] bg-ink p-5 text-paper shadow-raised [animation-delay:750ms] sm:-right-24 sm:w-72">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, filter: "blur(12px)", y: 8 }} animate={{ opacity: 1, filter: "blur(0px)", y: 0 }} exit={{ opacity: 0, filter: "blur(12px)", y: -8 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
            <LookBadge look={look} draw />
            <p className="mt-3 font-display text-xl leading-snug font-semibold">{text}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
