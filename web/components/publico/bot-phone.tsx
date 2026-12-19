"use client";

import { Alert02Icon, CheckmarkCircle02Icon, Copy01Icon, Notification03Icon, Search01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { APP_NAME } from "@/lib/config";
import { cn } from "@/lib/cn";

interface Case {
  key: string;
  tab: string;
  amount: string;
  to: string;
  reference: string;
  /** Lo que pregunta el cajero junto con la foto. */
  ask: string;
  /** Lo que encontramos por fuera del chat: el aviso del banco, o por qué no sirve. */
  signal: { icon: IconSvgElement; title: string; text: string };
  verdict: { icon: IconSvgElement; title: string; text: string; tone: string; rows: [string, string][] };
}

/** Datos inventados. Los textos son los que manda el bot (guias/GUIA-WHATSAPP.md §6.4). */
const CASES: Case[] = [
  {
    key: "real",
    tab: "Pago real",
    amount: "$38.500",
    to: "Tienda La Esquina",
    reference: "M4471902",
    ask: "¿Ya le puedo entregar?",
    signal: { icon: Notification03Icon, title: "Aviso de tu banco", text: "Recibiste $38.500 de Carlos Pérez" },
    verdict: { icon: CheckmarkCircle02Icon, title: "Pago verificado", text: "Tu banco ya avisó este pago y el comprobante coincide.", tone: "bg-emerald-100 text-emerald-900", rows: [["Monto", "$38.500"], ["Cliente", "Carlos Pérez"]] },
  },
  {
    key: "repetido",
    tab: "Repetido",
    amount: "$38.500",
    to: "Tienda La Esquina",
    reference: "M4471902",
    ask: "Me mandaron este otro",
    signal: { icon: Search01Icon, title: "Referencia M4471902", text: "La mandaron hoy a las 10:42 a. m." },
    verdict: { icon: Copy01Icon, title: "Este pago ya estaba registrado", text: "No lo sumé otra vez, así que la caja no queda inflada.", tone: "bg-rose-100 text-rose-900", rows: [["Monto", "$38.500"], ["Registrado", "Hoy, 10:42 a. m."]] },
  },
  {
    key: "otra",
    tab: "Otra cuenta",
    amount: "$120.000",
    to: "Cuenta *8810",
    reference: "M4472655",
    ask: "Dice que ya consignó",
    signal: { icon: Search01Icon, title: "Cuenta *8810", text: "No es una cuenta de tu negocio" },
    verdict: { icon: Alert02Icon, title: "Ese pago fue a otra cuenta", text: "No entregues el pedido hasta revisarlo.", tone: "bg-rose-100 text-rose-900", rows: [["Monto", "$120.000"], ["Destino", "Cuenta *8810"]] },
  },
];

const EASE = [0.16, 1, 0.3, 1] as const;
const ENTER = { initial: { opacity: 0, filter: "blur(12px)", y: 14 }, animate: { opacity: 1, filter: "blur(0px)", y: 0 }, transition: { duration: 0.55, ease: EASE } };

/** Qué tan avanzada va la conversación. */
const TYPING = 1;
const SIGNAL = 2;
const VERDICT = 3;

/**
 * El celular de la portada: un cajero manda un comprobante y el bot contesta.
 * Los tres casos pasan solos hasta que alguien toca uno.
 */
export function BotPhone({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.2 });
  const reduce = useReducedMotion();
  const current = CASES[index]!;

  useEffect(() => {
    if (!visible) return;
    if (reduce) {
      const id = setTimeout(() => setStep(VERDICT), 0);
      return () => clearTimeout(id);
    }
    const ids = [setTimeout(() => setStep(TYPING), 800), setTimeout(() => setStep(SIGNAL), 1700), setTimeout(() => setStep(VERDICT), 2800)];
    if (!picked) {
      ids.push(
        setTimeout(() => {
          setStep(0);
          setIndex((i) => (i + 1) % CASES.length);
        }, 7800),
      );
    }
    return () => ids.forEach(clearTimeout);
  }, [index, visible, picked, reduce]);

  function pick(i: number) {
    setPicked(true);
    if (i === index) return;
    setStep(0);
    setIndex(i);
  }

  return (
    <div ref={ref} className={cn("relative mx-auto w-full", className)}>
      <div className="relative h-full animate-rise [animation-delay:200ms]">
        <div className="h-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_90%,transparent)]">
          <div className="h-[112%] rounded-[4.6rem] bg-ink p-[0.7rem] shadow-raised">
            <div className="relative flex h-full flex-col overflow-hidden rounded-[3.9rem] bg-paper">
              <div className="flex h-12 shrink-0 items-center justify-between bg-card px-10 pt-2 text-sm font-semibold tabular-nums">
                <span>10:42</span>
                <span aria-hidden className="absolute top-3 left-1/2 h-7 w-24 -translate-x-1/2 rounded-full bg-ink" />
                <span aria-hidden className="flex h-3 w-6 rounded-[4px] p-[2px] ring-1 ring-ink/50">
                  <span className="w-3/4 rounded-[2px] bg-ink" />
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-3 bg-card px-6 pt-3 pb-4">
                <LogoMark className="size-11" />
                <div>
                  <p className="leading-tight font-semibold">{APP_NAME}</p>
                  <p className="text-sm text-ink-soft">{step === TYPING || step === SIGNAL ? "escribiendo…" : "en línea"}</p>
                </div>
              </div>

              <div className="px-4 pt-5 xl:px-5 lg:[@media(max-height:51rem)]:[zoom:0.82] 2xl:[@media(min-height:58rem)]:[zoom:1.15]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={current.key} {...ENTER} exit={{ opacity: 0, filter: "blur(12px)", transition: { duration: 0.25 } }} className="grid gap-3">
                    <ReceiptBubble item={current} />
                    {step === TYPING || step === SIGNAL ? <Typing /> : null}
                    {step >= VERDICT ? <VerdictBubble item={current} /> : null}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {step >= SIGNAL ? (
          <motion.div
            key={current.key}
            initial={{ opacity: 0, x: -36, filter: "blur(10px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(10px)", transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 190, damping: 24 }}
            className="absolute top-[8.5rem] -left-2 flex w-60 items-center gap-3 rounded-[1.35rem] bg-ink p-3 pr-4 text-paper shadow-raised sm:-left-16 lg:-left-12 xl:-left-28 xl:w-72 xl:p-3.5"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-lime text-ink">
              <Icon icon={current.signal.icon} draw className="size-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm text-paper/75">{current.signal.title}</span>
              <span className="block leading-snug font-medium text-pretty">{current.signal.text}</span>
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div role="group" aria-label="Mira qué contesta el bot" className="absolute bottom-5 left-1/2 flex -translate-x-1/2 animate-rise gap-1 rounded-[1.25rem] bg-card p-1.5 shadow-raised [animation-delay:700ms]">
        {CASES.map((item, i) => (
          <button key={item.key} type="button" aria-pressed={i === index} onClick={() => pick(i)} className="relative h-11 rounded-2xl px-4 text-[0.95rem] font-medium whitespace-nowrap active:scale-[0.97]">
            {i === index ? <motion.span layoutId="caso" transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-2xl bg-ink" /> : null}
            <span className={cn("relative transition-colors duration-200", i === index ? "text-paper" : "text-ink-soft")}>{item.tab}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const Time = ({ read = false }: { read?: boolean }) => (
  <span className="mt-1 flex items-center justify-end gap-0.5 text-xs text-ink-soft tabular-nums">
    10:42 a. m.
    {read ? <Icon icon={Tick02Icon} className="size-3.5 text-indigo" strokeWidth={2.4} /> : null}
  </span>
);

/** La captura que mandó el cliente, como la ve el cajero. */
function ReceiptBubble({ item }: { item: Case }) {
  return (
    <div className="ml-auto w-[15.5rem] rounded-[1.5rem] rounded-tr-md bg-lime p-1.5 xl:w-[17rem]">
      <div className="rounded-[1.15rem] bg-card px-4 py-4 text-center">
        <span className="mx-auto grid size-9 place-items-center rounded-full bg-indigo/10 text-indigo">
          <Icon icon={Tick02Icon} strokeWidth={2.4} />
        </span>
        <p className="mt-1.5 text-xs text-ink-soft">Transferencia exitosa</p>
        <p className="font-display text-[2rem] leading-tight font-semibold tracking-tight tabular-nums">{item.amount}</p>
        <dl className="mt-2 grid gap-1 border-t border-dashed border-ink/15 pt-2.5 text-xs">
          <Row label="Para" value={item.to} />
          <Row label="Comprobante" value={item.reference} />
        </dl>
      </div>
      <div className="px-2.5 pt-2 pb-1">
        <p className="text-[0.95rem]">{item.ask}</p>
        <Time read />
      </div>
    </div>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-ink-soft">{label}</dt>
    <dd className="font-medium tabular-nums">{value}</dd>
  </div>
);

const Typing = () => (
  <motion.div {...ENTER} className="flex h-11 w-fit items-center gap-1.5 rounded-[1.5rem] rounded-tl-md bg-card px-4">
    {[0, 1, 2].map((i) => (
      <span key={i} style={{ animationDelay: `${i * 160}ms` }} className="size-2 animate-[dot_1.1s_ease-in-out_infinite] rounded-full bg-ink-soft" />
    ))}
  </motion.div>
);

function VerdictBubble({ item: { verdict } }: { item: Case }) {
  return (
    <motion.div {...ENTER} className="w-[17.5rem] rounded-[1.5rem] rounded-tl-md bg-card p-1.5 xl:w-[21rem]">
      <div className={cn("flex items-center gap-2.5 rounded-[1.15rem] px-3.5 py-3", verdict.tone)}>
        <Icon icon={verdict.icon} draw className="size-6" strokeWidth={2} />
        <p className="leading-tight font-semibold">{verdict.title}</p>
      </div>
      <div className="px-3 pt-2.5 pb-1.5">
        <p className="text-[0.95rem] leading-snug">{verdict.text}</p>
        <dl className="mt-2.5 grid gap-1 text-sm">
          {verdict.rows.map(([label, value]) => (
            <Row key={label} label={label} value={value} />
          ))}
        </dl>
        <Time />
      </div>
    </motion.div>
  );
}
