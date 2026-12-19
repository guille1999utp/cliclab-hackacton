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

const DAY_MS = 86_400_000;
const WEEKS_BACK = 28;
const TOP_BANKS = 4;

/** Lo de varios días: cambia despacio, así que va aparte y el panel lo pide con menos frecuencia. Solo cuenta lo que entró. */
dashboardRouter.get("/dashboard/insights", async (req, res) => {
  const businessId = sessionBusiness(req).id;
  const now = new Date();
  const { from: today, to } = bogotaDayRange(bogotaDay());
  const ago = (days: number) => new Date(today.getTime() - days * DAY_MS);
  const monthAgo = ago(WEEKS_BACK - 1);
  const weekAgo = ago(6);

  const [hours, banks, payers, statuses, yesterday] = await Promise.all([
    prisma.$queryRaw<{ day: string; hour: number; count: number; amount: number; missing: number }[]>`
      SELECT to_char("occurredAt" - interval '5 hours', 'YYYY-MM-DD') AS day, extract(hour FROM "occurredAt" - interval '5 hours')::int AS hour,
             (count(*) FILTER (WHERE status = 'VERIFIED' OR (status = 'PENDING' AND origin = 'BANK')))::int AS count,
             coalesce(sum(amount) FILTER (WHERE status = 'VERIFIED' OR (status = 'PENDING' AND origin = 'BANK')), 0)::float8 AS amount,
             coalesce(sum(amount) FILTER (WHERE status = 'NOT_FOUND' OR (status = 'PENDING' AND origin <> 'BANK')), 0)::float8 AS missing
      FROM "Payment"
      WHERE "businessId" = ${businessId} AND "occurredAt" >= ${monthAgo} AND "occurredAt" < ${to}
      GROUP BY 1, 2`,
    prisma.$queryRaw<{ name: string; count: number; amount: number }[]>`
      SELECT coalesce("bankLabel", 'Otros') AS name, count(*)::int AS count, sum(amount)::float8 AS amount
      FROM "Payment"
      WHERE "businessId" = ${businessId} AND "occurredAt" >= ${weekAgo} AND "occurredAt" < ${to}
        AND (status = 'VERIFIED' OR (status = 'PENDING' AND origin = 'BANK'))
      GROUP BY 1 ORDER BY 3 DESC`,
    prisma.$queryRaw<{ name: string; count: number; amount: number }[]>`
      SELECT "payerName" AS name, count(*)::int AS count, sum(amount)::float8 AS amount
      FROM "Payment"
      WHERE "businessId" = ${businessId} AND "occurredAt" >= ${weekAgo} AND "occurredAt" < ${to} AND "payerName" IS NOT NULL
        AND (status = 'VERIFIED' OR (status = 'PENDING' AND origin = 'BANK'))
      GROUP BY 1 ORDER BY 3 DESC LIMIT 4`,
    prisma.payment.groupBy({ by: ["status"], where: { businessId, occurredAt: { gte: weekAgo, lt: to }, origin: { not: "BANK" } }, _count: true }),
    prisma.payment.aggregate({
      where: { businessId, occurredAt: { gte: ago(1), lte: new Date(now.getTime() - DAY_MS) }, OR: [{ status: "VERIFIED" }, { status: "PENDING", origin: "BANK" }] },
      _sum: { amount: true },
    }),
  ]);

  const days = Array.from({ length: 14 }, (_, i) => {
    const key = bogotaDay(ago(13 - i));
    const rows = hours.filter((r) => r.day === key);
    return { day: key, amount: addMoney(rows.map((r) => r.amount)), count: addMoney(rows.map((r) => r.count)), missing: addMoney(rows.map((r) => r.missing)) };
  });
  const total = (list: { amount: number; count: number }[]) => ({ amount: addMoney(list.map((d) => d.amount)), count: addMoney(list.map((d) => d.count)) });
  const rest = total(banks.slice(TOP_BANKS));
  const heat = new Map<string, number>();
  for (const r of hours.filter((h) => h.count)) {
    const key = `${new Date(`${r.day}T12:00:00Z`).getUTCDay()}-${r.hour}`;
    heat.set(key, (heat.get(key) ?? 0) + r.count);
  }
  const shown = (status: PaymentStatus) => statuses.find((s) => s.status === status)?._count ?? 0;

  res.json({
    yesterdaySoFar: Number(yesterday._sum.amount ?? 0),
    week: total(days.slice(7)),
    previousWeek: total(days.slice(0, 7)),
    days,
    banks: [...banks.slice(0, TOP_BANKS), ...(rest.count ? [{ name: "Otros", ...rest }] : [])],
    payers,
    // Solo los comprobantes: lo que avisó el banco sin foto no se puede comprobar.
    receipts: { verified: shown("VERIFIED"), pending: shown("PENDING"), notFound: shown("NOT_FOUND") },
    /** Pagos por día de la semana (0 = domingo) y hora, en las últimas cuatro semanas. */
    heat: [...heat].map(([key, count]) => ({ weekday: Number(key.split("-")[0]), hour: Number(key.split("-")[1]), count })),
  });
});
