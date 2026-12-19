import { z } from "zod";
import { prisma } from "../db.js";
import { formatCop } from "../lib/money.js";
import { formatBogota } from "../lib/time.js";
import { statusOf } from "../payments/filters.js";
import { toPayment } from "../routes/serialize.js";
import { STATUS_LABEL } from "./read-tools.js";

/** Un comprobante mandado en el chat. La foto ya pasó por `POST /receipts`; aquí viaja el resultado. */
export const RECEIPT_PART = "data-comprobante";

export const receiptInput = z.object({
  outcome: z.enum(["VERIFIED", "PENDING", "ATTACHED", "DUPLICATE", "WRONG_DESTINATION", "REJECTED"]),
  paymentId: z.string().max(40).nullable(),
  amount: z.number().min(0).nullable(),
  destination: z.string().max(80).nullable(),
  text: z.string().max(400).nullable(),
});

export type ReceiptPart = Omit<z.infer<typeof receiptInput>, "paymentId"> & { payment: ReturnType<typeof toPayment> | null };

/** El pago se lee de la base: del navegador solo se acepta cuál es. */
export async function readReceiptPart(businessId: string, { paymentId, ...part }: z.infer<typeof receiptInput>): Promise<ReceiptPart> {
  const payment = paymentId ? await prisma.payment.findFirst({ where: { id: paymentId, businessId } }) : null;
  return { ...part, payment: payment && (JSON.parse(JSON.stringify(toPayment(payment))) as ReturnType<typeof toPayment>) };
}

const MEANING: Record<ReceiptPart["outcome"], string> = {
  VERIFIED: "Cruzó con el aviso del banco: la plata entró. Quedó verificado.",
  PENDING: "Quedó guardado, pero el banco no ha avisado. Está esperando al banco.",
  ATTACHED: "El pago ya existía y se le pegó esta foto.",
  DUPLICATE: "Ese comprobante ya se había usado en otro pago. No se sumó dos veces y quedó como sospechoso.",
  WRONG_DESTINATION: "La transferencia fue a una cuenta que no es del negocio. Quedó como sospechoso.",
  REJECTED: "El sistema no lo aceptó: no es un comprobante legible. No se guardó nada.",
};

export function receiptForModel({ outcome, payment, amount, destination, text }: ReceiptPart): string {
  const facts = payment
    ? `Pago ${payment.id}: ${formatCop(payment.amount)} de ${payment.payerName ?? "sin nombre"}, ${payment.bankLabel ?? "banco sin leer"}, ${formatBogota(new Date(payment.occurredAt))}, estado ${STATUS_LABEL[statusOf(payment)]}.`
    : [amount ? `Monto: ${formatCop(amount)}.` : "", destination ? `Destino: ${destination}.` : ""].join(" ");
  return `[La persona adjuntó una foto de comprobante y el sistema ya la revisó. Resultado: ${MEANING[outcome]} ${facts}${outcome === "REJECTED" && text ? ` Motivo: ${text}` : ""}]`;
}
