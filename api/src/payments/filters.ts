import type { Payment, Prisma } from "@prisma/client";
import { bankByKey } from "../banks/catalog.js";
import { parseCop } from "../lib/money.js";
import { bankLabelFor } from "../receipts/bank-label.js";

/** Los cuatro estados que ve la persona. `UNCONFIRMED` es «Sin comprobante»: la plata entró. */
export const STATUSES = ["VERIFIED", "PENDING", "UNCONFIRMED", "NOT_FOUND"] as const;
export type Status = (typeof STATUSES)[number];

export const WHERE_STATUS: Record<Status, Prisma.PaymentWhereInput> = {
  VERIFIED: { status: "VERIFIED" },
  PENDING: { status: "PENDING", origin: { not: "BANK" } },
  UNCONFIRMED: { status: "PENDING", origin: "BANK" },
  NOT_FOUND: { status: "NOT_FOUND" },
};

export const statusOf = (p: Pick<Payment, "status" | "origin">): Status => (p.status === "PENDING" && p.origin === "BANK" ? "UNCONFIRMED" : p.status);

/** La plata que entró: la confirmada y la que avisó el banco aunque falte el comprobante. */
export const RECEIVED = ["VERIFIED", "UNCONFIRMED"] as const satisfies readonly Status[];

/** Como puede haber quedado guardado un banco: con el nombre del catálogo o con el del lector de comprobantes. */
export function bankLabels(key: string): string[] {
  const name = bankByKey(key)!.nombre;
  return [name, bankLabelFor(name)!];
}

/** Nombre, referencia o monto exacto. */
export function searchPayments(q: string): Prisma.PaymentWhereInput {
  const contains = { contains: q, mode: "insensitive" as const };
  const amount = /^[$\d.,\s]+$/.test(q) ? parseCop(q) : null;
  // Más de 12 cifras no cabe en la columna: es una referencia.
  return { OR: [{ payerName: contains }, { reference: contains }, ...(amount && amount < 1e12 ? [{ amount }] : [])] };
}
