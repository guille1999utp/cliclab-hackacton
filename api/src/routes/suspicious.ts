import type { SuspiciousKind } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { notFound } from "../lib/http-error.js";
import { sessionBusiness } from "../middleware/session.js";
import { addMoney, filters, pageQuery, slice } from "./query.js";
import { toSuspicious, withPayments } from "./serialize.js";

export const suspiciousRouter = Router();

const STATUSES = ["OPEN", "RESOLVED", "DISMISSED"] as const;
const KINDS = ["DUPLICATE", "NOT_FOUND", "TAMPERED", "WRONG_DESTINATION"] as const;

const listQuery = z.object({
  // Acepta varios separados por coma: la pestaña «Resueltos» junta RESOLVED y DISMISSED.
  status: z
    .string()
    .transform((v) => v.split(","))
    .pipe(z.array(z.enum(STATUSES, "Ese estado no existe.")))
    .optional(),
  kind: z.enum(KINDS, "Ese tipo no existe.").optional(),
  ...pageQuery(20),
});

suspiciousRouter.get("/suspicious", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const query = listQuery.parse(filters(req));
  const where = { businessId, status: query.status && { in: query.status }, kind: query.kind };
  const [data, total, open] = await Promise.all([
    prisma.suspiciousAttempt.findMany({ where, include: withPayments, orderBy: [{ attemptedAt: "desc" }, { id: "desc" }], ...slice(query) }),
    prisma.suspiciousAttempt.count({ where }),
    prisma.suspiciousAttempt.groupBy({ by: ["kind"], where: { businessId, status: "OPEN" }, _count: true, _sum: { amount: true } }),
  ]);
  const byKind = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<SuspiciousKind, number>;
  for (const group of open) byKind[group.kind] = group._count;
  res.json({
    data: data.map(toSuspicious),
    total,
    totals: {
      count: open.reduce((sum, g) => sum + g._count, 0),
      amount: addMoney(open.map((g) => g._sum.amount?.toNumber() ?? 0)),
      byKind,
    },
  });
});

const resolution = z.object({
  status: z.enum(["RESOLVED", "DISMISSED"], "Elige si era legítimo o lo descartas."),
  note: z.string().trim().max(300, "Máximo 300 caracteres.").nullish(),
});

suspiciousRouter.post("/suspicious/:id/resolve", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const { status, note } = resolution.parse(req.body);
  const attempt = await prisma.suspiciousAttempt.findFirst({ where: { id: req.params.id, businessId }, select: { id: true } });
  if (!attempt) throw notFound("Ese intento no existe.");
  const updated = await prisma.suspiciousAttempt.update({
    where: { id: attempt.id },
    data: { status, resolvedAt: new Date(), resolutionNote: note || null },
    include: withPayments,
  });
  res.json(toSuspicious(updated));
});
