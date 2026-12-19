import type { Payment } from "@prisma/client";
import { prisma } from "../db.js";
import { events } from "../events.js";
import { HttpError, notFound } from "../lib/http-error.js";
import { resolveNotFound } from "../matching/index.js";
import { withBusinessLock } from "../matching/lock.js";

/** El dueño dice que el pago sí entró. Lo usan el botón «Aprobar» del panel y el asistente. */
export async function approvePayment(businessId: string, id: string, note = "Aprobado a mano en el panel."): Promise<Payment> {
  const payment = await withBusinessLock(businessId, async () => {
    const current = await prisma.payment.findFirst({ where: { id, businessId } });
    if (!current) throw notFound("Ese pago no existe.");
    if (current.status === "VERIFIED") throw new HttpError(409, "ALREADY_VERIFIED", "Ese pago ya estaba verificado.");
    return prisma.$transaction(async (tx) => {
      await resolveNotFound(tx, current.id, note);
      await tx.bankNotice.updateMany({ where: { paymentId: current.id, status: "UNMATCHED" }, data: { status: "MATCHED" } });
      return tx.payment.update({ where: { id: current.id }, data: { status: "VERIFIED", verifiedAt: new Date() } });
    });
  });
  events.emit("payment.verified", { payment, via: "manual" });
  return payment;
}
