"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { motion, useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/brand/logo";
import { HourChart } from "@/components/panel/hour-chart";
import { PaymentList } from "@/components/panel/payment-list";
import { CountUp } from "@/components/ui/money";
import { cn } from "@/lib/cn";
import type { Bank, Dashboard, Payment } from "@/lib/types";

/** Datos inventados. Los componentes son los mismos del panel. */
const BANKS: Bank[] = [
  { key: "nequi", nombre: "Nequi", color: "#da0081", prioridad: 1, pideUltimos4: false },
  { key: "bancolombia", nombre: "Bancolombia", color: "#fdda24", prioridad: 2, pideUltimos4: true },
  { key: "daviplata", nombre: "Daviplata", color: "#ed1c27", prioridad: 3, pideUltimos4: false },
];

const HOURS: Dashboard["byHour"] = [
  [7, 46000, 0], [8, 92500, 0], [9, 71000, 0], [10, 138500, 0], [11, 64000, 22000], [12, 187000, 0], [13, 121000, 0], [14, 54000, 0], [15, 83000, 31500],
].map(([hour, verified, pending]) => ({ hour: hour!, verified: verified!, pending: pending! }));

const ROWS = [
  ["Mariana Ospina", 27800, "Nequi", "VERIFIED"],
  ["Andrés Villamil", 63000, "Bancolombia", "VERIFIED"],
  ["Luisa Cárdenas", 31500, "Daviplata", "PENDING"],
  ["Jhon Murillo", 18900, "Nequi", "VERIFIED"],
  ["Paola Rentería", 45200, "Bancolombia", "VERIFIED"],
] as const;

const payment = (i: number, minutesAgo: number): Payment => {
  const [payerName, amount, bankLabel, status] = ROWS[i]!;
  const at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  return { id: `demo-${i}`, status, origin: "WHATSAPP", amount, occurredAt: at, payerName, reference: null, bankLabel, accountLabel: null, destinationLast4: null, reportedByPhone: null, reportedByName: null, verifiedAt: null, createdAt: at, receiptUrl: null };
};

const BASE_TOTAL = 829200;
const noop = () => () => {};

/** El panel de verdad con datos de ejemplo: se endereza al bajar y van entrando pagos. */
export function PanelPreview() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.2"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [24, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.9, 1]);
  // Las horas son de ahora mismo: solo existen en el navegador.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  return (
    <div ref={ref} className="[perspective:1400px]">
      <motion.div
        role="img"
        aria-label="Vista del panel: total recibido hoy, pagos que van entrando con su banco y su estado, y la plata por hora."
        style={reduce ? undefined : { rotateX, scale }}
        className="h-[46rem] origin-top overflow-hidden rounded-[2.25rem] bg-paper p-3 shadow-raised ring-8 ring-card/60 sm:h-[44rem] sm:p-6"
      >
        {mounted ? <Screen /> : null}
      </motion.div>
    </div>
  );
}

function Screen() {
  const [client] = useState(() => {
    const c = new QueryClient();
    c.setQueryData(["banks"], BANKS);
    return c;
  });
  const [rows, setRows] = useState<Payment[]>(() => [payment(2, 4), payment(3, 11), payment(4, 19)]);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.35, once: true });

  useEffect(() => {
    if (!visible) return;
    const ids = [1, 0].map((row, n) => setTimeout(() => setRows((prev) => [payment(row, 0), ...prev]), 1200 + n * 2200));
    return () => ids.forEach(clearTimeout);
  }, [visible]);

  const added = rows.slice(0, rows.length - 3).reduce((sum, p) => sum + p.amount, 0);
  return (
    <QueryClientProvider client={client}>
      <div ref={ref} inert className="grid gap-3 sm:gap-4">
        <div className="flex items-center justify-between px-2 py-1">
          <Logo />
          <span className="font-medium text-ink-soft">Tienda La Esquina</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[1.7fr_1fr_1fr]">
          <Tile main label="Entró hoy" className="col-span-2 lg:col-span-1">
            <CountUp value={BASE_TOTAL + added} money />
          </Tile>
          <Tile label="Esperando al banco">
            <CountUp value={2} />
          </Tile>
          <Tile label="Ojo con estos" className="text-danger">
            <CountUp value={1} />
          </Tile>
        </div>
        <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[1.15fr_1fr]">
          <section className="overflow-hidden rounded-panel bg-card">
            <p className="px-4 pt-5 pb-3 font-display text-xl font-semibold tracking-tight sm:px-6">Lo último que entró</p>
            <PaymentList payments={rows} onOpen={() => {}} />
          </section>
          <section className="hidden rounded-panel bg-card p-6 lg:block">
            <HourChart data={HOURS} />
          </section>
        </div>
      </div>
    </QueryClientProvider>
  );
}

const Tile = ({ label, main = false, className, children }: { label: string; main?: boolean; className?: string; children: React.ReactNode }) => (
  <div className={cn("flex min-h-28 flex-col justify-between rounded-panel p-4 sm:min-h-36 sm:p-6", main ? "bg-indigo text-paper" : "bg-card", className)}>
    <span className={cn("leading-tight font-medium", !main && "text-ink")}>{label}</span>
    <span className={cn("font-display leading-none font-bold tracking-[-0.045em]", main ? "text-[clamp(2.75rem,6vw,4rem)] text-lime" : "text-4xl sm:text-5xl")}>{children}</span>
  </div>
);
