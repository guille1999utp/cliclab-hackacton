import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { bankByKey } from "../banks/catalog.js";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { isGmailConnected } from "../gmail/client.js";
import { syncGmail } from "../gmail/sync.js";
import { HttpError, notFound } from "../lib/http-error.js";
import { formatCop } from "../lib/money.js";
import { errorTag } from "../lib/text.js";
import { sessionBusiness } from "../middleware/session.js";
import { storeNotice } from "../notices/ingest.js";
import { filters, pageQuery, slice } from "./query.js";
import { toIncoming, toNotice, toPayment } from "./serialize.js";

/** Avisos del banco, «Revisar ahora» y el simulador de la demo. */
export const noticesRouter = Router();

/** `?income=true`: pagos recibidos. `?income=false`: descartados. Sin él, todos. */
const listQuery = z.object({ income: z.enum(["true", "false"], "income va en true o false.").optional(), ...pageQuery(20) });
const WHERE_INCOME: Record<"true" | "false", Prisma.BankNoticeWhereInput> = { true: { isIncome: true }, false: { status: "IGNORED" } };

noticesRouter.get("/notices", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const { income, page, pageSize } = listQuery.parse(filters(req));
  const where = { businessId, ...(income && WHERE_INCOME[income]) };
  const [data, total] = await Promise.all([
    prisma.bankNotice.findMany({
      where,
      include: { payment: { select: { status: true } } },
      orderBy: [{ receivedAt: "desc" }, { id: "desc" }],
      ...slice({ page, pageSize }),
    }),
    prisma.bankNotice.count({ where }),
  ]);
  res.json({ data: data.map((n) => toNotice(n, n.payment?.status ?? null)), page, pageSize, total });
});

/** Una primera lectura de Gmail trae correos de ayer: eso no se anuncia. */
export const JUST_IN_MS = 10 * 60_000;
const incomingQuery = z.object({ after: z.iso.datetime("after va en formato ISO.").optional() });

/** La plata que entró después de `after`, para decirla en voz alta. Sin `after`, solo desde dónde contar. */
noticesRouter.get("/notices/incoming", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const { after } = incomingQuery.parse(filters(req));
  if (!after) {
    const last = await prisma.bankNotice.findFirst({ where: { businessId }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    return void res.json({ data: [], cursor: last?.createdAt ?? new Date(0) });
  }
  const notices = await prisma.bankNotice.findMany({
    where: { businessId, isIncome: true, status: { not: "IGNORED" }, createdAt: { gt: new Date(after) }, receivedAt: { gte: new Date(Date.now() - JUST_IN_MS) } },
    include: { payment: { select: { payerName: true, bankLabel: true } } },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  res.json({ data: notices.map((n) => toIncoming(n, n.payment)), cursor: notices.at(-1)?.createdAt ?? after });
});

noticesRouter.post("/gmail/sync", async (req, res) => {
  const business = sessionBusiness(req);
  if (!(await isGmailConnected(business.ownerId))) throw new HttpError(409, "GMAIL_NOT_CONNECTED", "Primero conecta tu Gmail.");
  try {
    await syncGmail(business.id);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error(`[gmail] negocio ${business.id}: ${errorTag(err)}`);
    throw new HttpError(502, "GMAIL_UNAVAILABLE", "Gmail no respondió. Intenta otra vez en un momento.");
  }
  const { gmailEmail, gmailLastSyncAt } = await prisma.business.findUniqueOrThrow({ where: { id: business.id } });
  res.json({ gmail: { connected: true, email: gmailEmail, lastSyncAt: gmailLastSyncAt } });
});

const devNotice = z.object({
  amount: z.number({ error: "Escribe un monto." }).min(0.01, "Escribe un monto mayor que cero.").max(1e11, "Ese monto es muy grande."),
  payerName: z.string().trim().max(80, "Máximo 80 caracteres.").nullish(),
  bankKey: z
    .string()
    .refine((key) => bankByKey(key)?.activo, "Ese banco no está en la lista.")
    .nullish(),
});

/** Plan B de la demo: un aviso simulado que corre el mismo cruce que uno real. */
noticesRouter.post("/dev/notice", async (req, res) => {
  if (!config.ENABLE_DEV_TOOLS) throw notFound("Esa ruta no existe.");
  const { id: businessId } = sessionBusiness(req);
  const input = devNotice.parse(req.body);
  const amount = Math.round(input.amount * 100) / 100;
  const payerName = input.payerName || null;
  const now = new Date();
  const { notice, payment, outcome } = await storeNotice({
    businessId,
    channel: "SIMULATED",
    providerId: `sim-${randomUUID()}`,
    bankKey: input.bankKey ?? null,
    isIncome: true,
    kind: "INCOME_RECEIVED",
    amount,
    occurredAt: now,
    receivedAt: now,
    payerName,
    excerpt: `Aviso simulado: recibiste ${formatCop(amount)}${payerName ? ` de ${payerName}` : ""}.`,
  });
  res.status(201).json({ notice: toNotice(notice, payment?.status ?? null), payment: payment && toPayment(payment), outcome });
});
