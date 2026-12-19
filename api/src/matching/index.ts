import type { BankNotice, Payment, Prisma } from "@prisma/client";
import { bankByKey } from "../banks/catalog.js";
import { prisma } from "../db.js";
import { bogotaDayRange } from "../lib/time.js";
import { couldBeLateNotice, pickMatch, sameReference } from "./rules.js";

/** Lo que se sabe de un comprobante al buscar su aviso del banco. */
export interface ReceiptMatchInput {
  amount: number;
  occurredAt: Date;
  reference: string | null;
  destinationLast4: string | null;
}

/** Lo que un comprobante le pega a un pago que ya había avisado el banco. Desde el panel va sin teléfono ni mensaje. */
export interface ReceiptData {
  receiptSha256: string;
  receiptPath: string | null;
  reportedByPhone: string | null;
  reportedByName: string | null;
  waMessageId: string | null;
  payerName: string | null;
  reference: string | null;
  destinationLast4: string | null;
  minutePrecise: boolean;
}

/** Datos de un aviso de ingreso, antes o después de guardarlo. */
export type IncomeNotice = Pick<BankNotice, "businessId" | "bankKey" | "occurredAt" | "receivedAt" | "payerName" | "reference" | "accountLast4"> & {
  amount: number;
};

const DAY_MS = 24 * 60 * 60_000;

const paymentFacts = (payment: Payment) => ({
  payment,
  amount: payment.amount.toNumber(),
  occurredAt: payment.occurredAt,
  reference: payment.reference,
  last4: payment.destinationLast4,
});

/** Sin hora del banco, vale la de llegada del aviso. */
const noticeMoment = (notice: Pick<BankNotice, "occurredAt" | "receivedAt">) => notice.occurredAt ?? notice.receivedAt;

/** Deja el pago verificado y llena lo que le faltaba con lo que dijo el banco. */
const verifiedBy = (payment: Payment, notice: Pick<BankNotice, "bankKey" | "payerName" | "reference">) => ({
  status: "VERIFIED" as const,
  verifiedAt: new Date(),
  payerName: payment.payerName ?? notice.payerName,
  reference: payment.reference ?? notice.reference,
  bankLabel: payment.bankLabel ?? bankByKey(notice.bankKey)?.nombre ?? null,
});

/** Pago PENDING/BANK de la misma plata (el aviso llegó antes que la foto). */
export async function findBankPaymentForReceipt(businessId: string, receipt: ReceiptMatchInput): Promise<Payment | null> {
  const { from, to } = bogotaDayRange(receipt.occurredAt);
  const payments = await prisma.payment.findMany({
    where: { businessId, status: "PENDING", origin: "BANK", amount: receipt.amount, occurredAt: { gte: from, lt: to } },
  });
  return pickMatch({ ...receipt, last4: receipt.destinationLast4 }, payments.map(paymentFacts))?.payment ?? null;
}

/** Le pega el comprobante a ese pago y lo deja VERIFIED. No emite evento. */
export async function verifyWithBankPayment(bankPaymentId: string, receipt: ReceiptData): Promise<Payment> {
  const { payerName, reference, destinationLast4, ...received } = receipt;
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: bankPaymentId } });
  const [verified] = await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: {
        ...received,
        payerName: payment.payerName ?? payerName,
        reference: payment.reference ?? reference,
        destinationLast4: payment.destinationLast4 ?? destinationLast4,
        status: "VERIFIED",
        verifiedAt: new Date(),
      },
    }),
    prisma.bankNotice.updateMany({ where: { paymentId: payment.id, status: "UNMATCHED" }, data: { status: "MATCHED" } }),
  ]);
  return verified;
}

/** Busca un aviso UNMATCHED que cuadre; si lo hay, verifica. Devuelve el pago actualizado. No emite evento. */
export async function matchPayment(paymentId: string): Promise<Payment> {
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
  if (payment.status !== "PENDING") return payment;
  const { from, to } = bogotaDayRange(payment.occurredAt);
  const notices = await prisma.bankNotice.findMany({
    where: {
      businessId: payment.businessId,
      status: "UNMATCHED",
      isIncome: true,
      paymentId: null,
      amount: payment.amount,
      // Un pago de las 11:59 p. m. puede avisar pasada la medianoche; el día exacto lo revisa pickMatch.
      receivedAt: { gte: from, lt: new Date(to.getTime() + DAY_MS) },
    },
  });
  const match = pickMatch(
    paymentFacts(payment),
    notices.map((notice) => ({
      notice,
      amount: payment.amount.toNumber(),
      occurredAt: noticeMoment(notice),
      reference: notice.reference,
      last4: notice.accountLast4,
    })),
  );
  if (!match) return payment;
  const [verified] = await prisma.$transaction([
    prisma.payment.update({ where: { id: payment.id }, data: verifiedBy(payment, match.notice) }),
    prisma.bankNotice.update({ where: { id: match.notice.id }, data: { status: "MATCHED", paymentId: payment.id } }),
  ]);
  return verified;
}

/**
 * Llega un aviso de ingreso (§8.2): verifica el comprobante que lo esperaba o crea
 * un pago «Sin comprobante». Corre dentro de withBusinessLock; quien llama guarda
 * el aviso con el pago devuelto y emite el evento después de confirmar la transacción.
 */
export async function crossNotice(tx: Prisma.TransactionClient, notice: IncomeNotice): Promise<{ payment: Payment; outcome: "MATCHED" | "CREATED" }> {
  const { businessId, amount } = notice;
  const occurredAt = noticeMoment(notice);
  const { from, to } = bogotaDayRange(occurredAt);
  const facts = { amount, occurredAt, reference: notice.reference, last4: notice.accountLast4 };
  const sameMoney = { businessId, amount, occurredAt: { gte: from, lt: to } };

  const waiting = await tx.payment.findMany({ where: { ...sameMoney, status: "PENDING", origin: { in: ["WHATSAPP", "MANUAL"] } } });
  const match = pickMatch(facts, waiting.map(paymentFacts));
  if (match) {
    const payment = await tx.payment.update({ where: { id: match.payment.id }, data: verifiedBy(match.payment, notice) });
    return { payment, outcome: "MATCHED" };
  }

  const notFound = await tx.payment.findMany({
    where: { ...sameMoney, status: "NOT_FOUND", createdAt: { gte: new Date(Date.now() - 7 * DAY_MS) } },
    include: { suspicious: { where: { kind: "NOT_FOUND" }, orderBy: { attemptedAt: "desc" }, take: 1 } },
  });
  const late = pickMatch(
    facts,
    notFound
      .filter((p) => sameReference(p.reference, notice.reference) || couldBeLateNotice(occurredAt, p.suspicious[0]?.attemptedAt ?? p.createdAt))
      .map(paymentFacts),
  );
  if (late) {
    const payment = await tx.payment.update({ where: { id: late.payment.id }, data: verifiedBy(late.payment, notice) });
    await resolveNotFound(tx, payment.id, "El aviso del banco llegó tarde y confirmó el pago.");
    return { payment, outcome: "MATCHED" };
  }

  const bank = bankByKey(notice.bankKey);
  const payment = await tx.payment.create({
    data: {
      businessId,
      status: "PENDING",
      origin: "BANK",
      amount,
      occurredAt,
      payerName: notice.payerName,
      reference: notice.reference,
      bankLabel: bank?.nombre ?? null,
      accountLabel: bank && notice.accountLast4 ? `${bank.nombre} *${notice.accountLast4}` : null,
      destinationLast4: notice.accountLast4,
    },
  });
  return { payment, outcome: "CREATED" };
}

/** Cierra el intento «No encontrado» de un pago que al final sí entró. */
export const resolveNotFound = (tx: Prisma.TransactionClient, paymentId: string, note: string) =>
  tx.suspiciousAttempt.updateMany({
    where: { paymentId, kind: "NOT_FOUND", status: "OPEN" },
    data: { status: "RESOLVED", resolvedAt: new Date(), resolutionNote: note },
  });
