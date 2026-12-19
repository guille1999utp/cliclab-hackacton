import type { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { bankByKey } from "../banks/catalog.js";
import { prisma } from "../db.js";
import { notFound } from "../lib/http-error.js";
import { bogotaDayRange } from "../lib/time.js";
import { sessionBusiness } from "../middleware/session.js";
import { approvePayment } from "../payments/actions.js";
import { bankLabels, RECEIVED, searchPayments, STATUSES, type Status, statusOf, WHERE_STATUS } from "../payments/filters.js";
import { addMoney, day, filters, pageQuery, slice } from "./query.js";
import { toNotice, toPayment, toSuspicious, withPayments } from "./serialize.js";

export const paymentsRouter = Router();

const pesos = z.coerce.number("El monto va en números.").int("El monto va sin centavos.").min(0, "El monto no puede ser negativo.").max(1e12 - 1, "Ese monto es muy grande.");

const listQuery = z.object({
  status: z.enum(STATUSES, "Ese estado no existe.").optional(),
  q: z.string().trim().max(80, "Busca con menos de 80 caracteres.").optional(),
  from: day.optional(),
  to: day.optional(),
  /** Claves de bancos.json separadas por coma: `NEQUI,BANCOLOMBIA`. */
  bank: z
    .string()
    .transform((v) => [...new Set(v.split(",").filter(Boolean))])
    .refine((keys) => keys.every((key) => bankByKey(key)), "Ese banco no existe.")
    .optional(),
  min: pesos.optional(),
  max: pesos.optional(),
  ...pageQuery(12),
});

paymentsRouter.get("/payments", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const query = listQuery.parse(filters(req));
  const where: Prisma.PaymentWhereInput = {
    businessId,
    occurredAt: { gte: query.from && bogotaDayRange(query.from).from, lt: query.to && bogotaDayRange(query.to).to },
    amount: { gte: query.min, lte: query.max },
    bankLabel: query.bank?.length ? { in: query.bank.flatMap(bankLabels) } : undefined,
    AND: [query.status ? WHERE_STATUS[query.status] : {}, query.q ? searchPayments(query.q) : {}],
  };
  const [data, groups] = await Promise.all([
    prisma.payment.findMany({ where, orderBy: [{ occurredAt: "desc" }, { id: "desc" }], ...slice(query) }),
    prisma.payment.groupBy({ by: ["status", "origin"], where, _count: true, _sum: { amount: true } }),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, { count: 0, amount: 0 }])) as Record<Status, { count: number; amount: number }>;
  for (const group of groups) {
    const bucket = byStatus[statusOf(group)];
    bucket.count += group._count;
    bucket.amount = addMoney([bucket.amount, group._sum.amount?.toNumber() ?? 0]);
  }
  const buckets = Object.values(byStatus);
  const count = buckets.reduce((total, b) => total + b.count, 0);
  // Lo que suma es la plata que de verdad entró. Lo que el banco no ha confirmado va aparte, en `byStatus`.
  const totals = { count, amount: addMoney(RECEIVED.map((s) => byStatus[s].amount)), received: RECEIVED.reduce((total, s) => total + byStatus[s].count, 0), byStatus };
  res.json({ data: data.map(toPayment), page: query.page, pageSize: query.pageSize, total: count, totals });
});

paymentsRouter.get("/payments/:id", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, businessId },
    include: {
      notices: { orderBy: { receivedAt: "asc" } },
      suspicious: { include: withPayments },
      originalSuspicious: { include: withPayments },
    },
  });
  if (!payment) throw notFound("Ese pago no existe.");
  // Los intentos sobre este pago y los que quisieron usar su comprobante otra vez.
  const attempts = [...payment.suspicious, ...payment.originalSuspicious.filter((s) => s.paymentId !== payment.id)];
  res.json({
    ...toPayment(payment),
    notices: payment.notices.map((n) => toNotice(n, payment.status)),
    suspicious: attempts.sort((a, b) => b.attemptedAt.getTime() - a.attemptedAt.getTime()).map(toSuspicious),
  });
});

paymentsRouter.post("/payments/:id/approve", async (req, res) => {
  res.json(toPayment(await approvePayment(sessionBusiness(req).id, req.params.id)));
});
