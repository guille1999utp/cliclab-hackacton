import type { PaymentOrigin, PaymentStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { isGmailConnected } from "../gmail/client.js";
import { bogotaDay, bogotaDayRange } from "../lib/time.js";
import { sessionBusiness } from "../middleware/session.js";
import { addMoney, day, filters } from "./query.js";
import { toPayment } from "./serialize.js";

/** El tablero del día, en hora de Bogotá. El panel no suma nada. */
export const dashboardRouter = Router();

interface HourRow {
  hour: number;
  status: PaymentStatus;
  origin: PaymentOrigin;
  count: number;
  amount: number;
}

dashboardRouter.get("/dashboard", async (req, res) => {
  const business = sessionBusiness(req);
  const { date = bogotaDay() } = z.object({ date: day.optional() }).parse(filters(req));
  const { from, to } = bogotaDayRange(date);
  const businessId = business.id;
  const today = { gte: from, lt: to };

  const [rows, suspicious, recent, connected, lastEmail, phones] = await Promise.all([
    prisma.$queryRaw<HourRow[]>`
      SELECT extract(hour FROM "occurredAt" - interval '5 hours')::int AS hour, status::text, origin::text,
             count(*)::int AS count, sum(amount)::float8 AS amount
      FROM "Payment"
      WHERE "businessId" = ${businessId} AND "occurredAt" >= ${from} AND "occurredAt" < ${to}
      GROUP BY 1, 2, 3`,
    prisma.suspiciousAttempt.count({ where: { businessId, status: "OPEN", attemptedAt: today } }),
    prisma.payment.findMany({ where: { businessId, occurredAt: today }, orderBy: { createdAt: "desc" }, take: 10 }),
    isGmailConnected(business.ownerId),
    prisma.bankNotice.aggregate({ where: { businessId, channel: "EMAIL" }, _max: { receivedAt: true } }),
    prisma.device.aggregate({ where: { businessId, revokedAt: null }, _count: true, _max: { lastEventAt: true } }),
  ]);

  const sum = (key: "count" | "amount", match: (row: HourRow) => boolean) => addMoney(rows.filter(match).map((row) => row[key]));
  const verified = (r: HourRow) => r.status === "VERIFIED";
  const unconfirmed = (r: HourRow) => r.status === "PENDING" && r.origin === "BANK";
  const pending = (r: HourRow) => r.status === "PENDING" && r.origin !== "BANK";
  // Si el banco avisó, la plata entró, aunque falte el comprobante.
  const received = (r: HourRow) => verified(r) || unconfirmed(r);

  res.json({
    date,
    // `received` es solo lo verificado: la app del celular le suma lo demás por su cuenta.
    totals: { received: sum("amount", verified), entered: sum("amount", received), count: sum("count", () => true) },
    kpis: {
      verified: sum("count", verified),
      pending: sum("count", pending),
      unconfirmed: sum("count", unconfirmed),
      suspicious,
    },
    byHour: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      verified: sum("amount", (r) => r.hour === hour && received(r)),
      pending: sum("amount", (r) => r.hour === hour && pending(r)),
    })),
    recent: recent.map(toPayment),
    gmail: { connected, lastSyncAt: business.gmailLastSyncAt, lastNoticeAt: lastEmail._max.receivedAt },
    phones: { count: phones._count, lastEventAt: phones._max.lastEventAt },
  });
});
