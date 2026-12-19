import type { BankNotice, Payment, PaymentStatus, SuspiciousAttempt } from "@prisma/client";
import { bankByKey } from "../banks/catalog.js";

// Formas de web/lib/types.ts: Decimal → número y sin rutas internas del bucket.

const receiptUrl = (payment: Pick<Payment, "id" | "receiptPath"> | null | undefined) =>
  payment?.receiptPath ? `/api/v1/payments/${payment.id}/receipt` : null;

export const toPayment = (p: Payment) => ({
  id: p.id,
  status: p.status,
  origin: p.origin,
  amount: p.amount.toNumber(),
  occurredAt: p.occurredAt,
  payerName: p.payerName,
  reference: p.reference,
  bankLabel: p.bankLabel,
  accountLabel: p.accountLabel,
  destinationLast4: p.destinationLast4,
  reportedByPhone: p.reportedByPhone,
  reportedByName: p.reportedByName,
  verifiedAt: p.verifiedAt,
  createdAt: p.createdAt,
  receiptUrl: receiptUrl(p),
});

export const toNotice = (n: BankNotice, paymentStatus: PaymentStatus | null) => ({
  id: n.id,
  channel: n.channel,
  bankKey: n.bankKey,
  bankLabel: bankByKey(n.bankKey)?.nombre ?? null,
  isIncome: n.isIncome,
  kind: n.kind,
  amount: n.amount?.toNumber() ?? null,
  occurredAt: n.occurredAt,
  receivedAt: n.receivedAt,
  payerName: n.payerName,
  reference: n.reference,
  excerpt: n.excerpt,
  status: n.status,
  paymentId: n.paymentId,
  paymentStatus,
});

/** Lo que el panel dice en voz alta cuando entra plata. */
export const toIncoming = (n: BankNotice, payment: Pick<Payment, "payerName" | "bankLabel"> | null) => ({
  id: n.id,
  amount: n.amount?.toNumber() ?? 0,
  payerName: n.payerName ?? payment?.payerName ?? null,
  bankLabel: bankByKey(n.bankKey)?.nombre ?? payment?.bankLabel ?? null,
});

export const withPayments = { payment: true, originalPayment: true } as const;

export const toSuspicious = (s: SuspiciousAttempt & { payment: Payment | null; originalPayment: Payment | null }) => ({
  id: s.id,
  kind: s.kind,
  status: s.status,
  amount: s.amount?.toNumber() ?? null,
  payerName: s.payerName,
  reference: s.reference,
  bankLabel: s.bankLabel,
  occurredAt: s.occurredAt,
  attemptedAt: s.attemptedAt,
  reportedByPhone: s.reportedByPhone,
  reportedByName: s.reportedByName,
  reason: s.reason,
  paymentId: s.paymentId,
  originalPayment: s.originalPayment && {
    id: s.originalPayment.id,
    amount: s.originalPayment.amount.toNumber(),
    occurredAt: s.originalPayment.occurredAt,
  },
  receiptUrl: receiptUrl(s.originalPayment) ?? receiptUrl(s.payment),
  resolvedAt: s.resolvedAt,
  resolutionNote: s.resolutionNote,
});
