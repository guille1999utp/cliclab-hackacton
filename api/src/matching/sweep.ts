import type { Payment } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { events } from "../events.js";
import { gmailAccount } from "../gmail/client.js";
import { errorTag } from "../lib/text.js";
import { matchPayment } from "./index.js";
import { withBusinessLock } from "./lock.js";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * Pagos que esperan al banco hace más de NOT_FOUND_AFTER_MINUTES (§8.4). Solo de
 * negocios con forma de confirmar (Gmail o celular, y algún aviso en 30 días): sin
 * eso, decir que el pago no entró sería injusto.
 */
export async function notFoundSweep(businessId?: string): Promise<void> {
  const now = Date.now();
  const expired = await prisma.payment.findMany({
    where: {
      businessId,
      status: "PENDING",
      origin: { in: ["WHATSAPP", "MANUAL"] },
      createdAt: { lt: new Date(now - config.NOT_FOUND_AFTER_MINUTES * MINUTE_MS), gt: new Date(now - 2 * DAY_MS) },
      business: {
        notices: { some: { receivedAt: { gte: new Date(now - 30 * DAY_MS) } } },
        OR: [{ owner: { accounts: { some: gmailAccount } } }, { devices: { some: { revokedAt: null } } }],
      },
    },
    select: { id: true, businessId: true },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  for (const { id, businessId } of expired) {
    try {
      await closeExpired(id, businessId);
    } catch (err) {
      console.error(`[job:notFoundSweep] pago ${id}: ${errorTag(err)}`);
    }
  }
}

async function closeExpired(paymentId: string, businessId: string): Promise<void> {
  const emit = await withBusinessLock(businessId, async () => {
    // Pudo resolverse entre la consulta y este turno en la fila: ese camino ya avisó.
    const current = await prisma.payment.findUnique({ where: { id: paymentId }, select: { status: true } });
    if (current?.status !== "PENDING") return null;
    const payment = await matchPayment(paymentId);
    if (payment.status === "VERIFIED") return () => events.emit("payment.verified", { payment, via: "notice" });
    const marked = await markNotFound(payment);
    return () => events.emit("payment.not_found", marked);
  });
  emit?.();
}

async function markNotFound(payment: Payment) {
  const minutes = config.NOT_FOUND_AFTER_MINUTES;
  const [updated, attempt] = await prisma.$transaction([
    prisma.payment.update({ where: { id: payment.id }, data: { status: "NOT_FOUND" } }),
    prisma.suspiciousAttempt.create({
      data: {
        businessId: payment.businessId,
        kind: "NOT_FOUND",
        channel: "ENGINE",
        paymentId: payment.id,
        amount: payment.amount,
        payerName: payment.payerName,
        reference: payment.reference,
        bankLabel: payment.bankLabel,
        occurredAt: payment.occurredAt,
        reportedByPhone: payment.reportedByPhone,
        reportedByName: payment.reportedByName,
        receiptPath: payment.receiptPath,
        reason: `${minutes === 1 ? "Pasó 1 minuto" : `Pasaron ${minutes} minutos`} y el banco no reportó este pago.`,
      },
    }),
  ]);
  return { payment: updated, attempt };
}
