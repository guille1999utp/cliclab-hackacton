"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { BankPicker, type BankSelection } from "@/components/ui/bank-picker";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Money } from "@/components/ui/money";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatTime } from "@/lib/format";
import { useDevNotice } from "@/lib/queries";

/** Plan B de la demo: inventa el aviso si el banco se demora. */
export function LabView() {
  const [amount, setAmount] = useState("");
  const [payer, setPayer] = useState("");
  const [bank, setBank] = useState<BankSelection>({ NEQUI: "" });
  const [error, setError] = useState<string | null>(null);
  const send = useDevNotice();
  const digits = Number(amount.replace(/\D/g, ""));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!digits) return setError("Escribe un monto.");
    send.mutate({ amount: digits, payerName: payer.trim() || undefined, bankKey: Object.keys(bank)[0] });
  }

  const result = send.data;
  return (
    <div className="grid items-start gap-2.5 pt-2 lg:grid-cols-[1.3fr_1fr]">
      <form onSubmit={submit} className="grid gap-5 rounded-panel bg-card p-5 sm:p-8">
        <p className="max-w-prose text-ink-soft">Crea un aviso de mentira como si lo hubiera mandado el banco y lo cruza con tus comprobantes. Sirve para probar sin mover plata.</p>
        <Field label="Monto" prefix="$" inputMode="numeric" placeholder="38.500" value={digits ? digits.toLocaleString("es-CO") : ""} onChange={(e) => { setAmount(e.target.value); setError(null); }} error={error} />
        <Field label="Quién pagó (opcional)" placeholder="Yurani Castaño" value={payer} onChange={(e) => setPayer(e.target.value)} />
        <div className="grid gap-2">
          <span className="text-sm font-medium">Banco</span>
          <BankPicker value={bank} onChange={setBank} single withLast4={false} />
        </div>
        <Button type="submit" size="lg" loading={send.isPending}>
          Simular aviso
        </Button>
      </form>
      {result?.payment ? (
        <section key={result.notice.id} aria-live="polite" className="animate-rise rounded-panel bg-lime p-6 sm:p-8">
          <StatusBadge status={result.payment.status} origin={result.payment.origin} draw className="bg-card/80" />
          <p className="mt-4 font-display text-4xl font-bold tracking-[-0.045em]">
            <Money value={result.payment.amount} />
          </p>
          <p className="mt-2 text-lg">{result.outcome === "MATCHED" ? `Cruzó con el pago de las ${formatTime(result.payment.occurredAt)}.` : "Creó un pago sin comprobante."}</p>
          <Link href={`/pagos?detalle=${result.payment.id}`} className="mt-4 inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            Ver el pago
          </Link>
        </section>
      ) : null}
    </div>
  );
}
