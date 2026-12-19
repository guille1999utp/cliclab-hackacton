import type { OriginalView, PaymentView } from "../whatsapp/messages.js";

interface PaymentLike {
  id: string;
  amount: unknown; // Prisma.Decimal
  payerName: string | null;
  bankLabel: string | null;
  occurredAt: Date;
  reference: string | null;
  createdAt: Date;
}

export function paymentView(p: Omit<PaymentLike, "id" | "createdAt">): PaymentView {
  return {
    amount: Number(p.amount),
    payerName: p.payerName,
    bankLabel: p.bankLabel,
    occurredAt: p.occurredAt,
    reference: p.reference,
  };
}

export function originalView(p: PaymentLike): OriginalView {
  return {
    paymentId: p.id,
    amount: Number(p.amount),
    occurredAt: p.occurredAt,
    reference: p.reference,
    registeredAt: p.createdAt,
  };
}
