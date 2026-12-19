import { Router } from "express";
import { z } from "zod";
import { GMAIL_SCOPE } from "../auth.js";
import { bankByKey, banks } from "../banks/catalog.js";
import { prisma } from "../db.js";
import { HttpError, notFound } from "../lib/http-error.js";
import { normalizePhone } from "../lib/phone.js";
import { sessionBusiness, sessionUser } from "../middleware/session.js";

/** Usuario, negocio, cuentas donde recibe y números autorizados. */
export const accountRouter = Router();

const name = (label: string) => z.string({ error: `Escribe ${label}.` }).trim().min(2, `Escribe ${label}.`).max(60, "Máximo 60 caracteres.");

const phone = z.string({ error: "Escribe el número de WhatsApp." }).transform((value, ctx) => {
  const normalized = normalizePhone(value);
  if (!normalized) {
    ctx.addIssue({ code: "custom", message: "Escribe un celular de 10 dígitos que empiece por 3." });
    return z.NEVER;
  }
  return normalized;
});

const receivingAccount = z.object({
  bankKey: z.string().refine((key) => bankByKey(key), "Ese banco no está en la lista."),
  last4: z.string().regex(/^\d{4}$/, "Son los últimos 4 dígitos.").nullish(),
  label: z.string().trim().max(40).nullish(),
});

const isPhoneTaken = (err: unknown) => (err as { code?: string })?.code === "P2002";
const phoneTaken = () => new HttpError(409, "PHONE_TAKEN", "Ese número ya está en otro negocio.");

accountRouter.get("/me", async (req, res) => {
  const user = sessionUser(req);
  const google = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "google", scope: { contains: GMAIL_SCOPE } },
    select: { id: true },
  });
  res.json({
    user,
    business: req.business ?? null,
    gmail: {
      connected: Boolean(google),
      email: req.business?.gmailEmail ?? null,
      lastSyncAt: req.business?.gmailLastSyncAt ?? null,
    },
  });
});

accountRouter.post("/onboarding", async (req, res) => {
  const user = sessionUser(req);
  if (req.business) throw new HttpError(409, "ALREADY_ONBOARDED", "Tu negocio ya está registrado.");
  const input = z
    .object({
      ownerName: name("tu nombre"),
      businessName: name("el nombre de tu negocio"),
      whatsapp: phone,
      holderName: z.string().trim().max(80).nullish(),
      accounts: z.array(receivingAccount).max(10).default([]),
    })
    .parse(req.body);
  try {
    const [, business] = await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { name: input.ownerName } }),
      prisma.business.create({
        data: {
          ownerId: user.id,
          name: input.businessName,
          holderName: input.holderName || null,
          members: { create: { name: input.ownerName, phone: input.whatsapp, role: "OWNER" } },
          accounts: { create: input.accounts },
        },
      }),
    ]);
    res.status(201).json({ business });
  } catch (err) {
    if (isPhoneTaken(err)) throw phoneTaken();
    throw err;
  }
});

accountRouter.patch("/business", async (req, res) => {
  const { id } = sessionBusiness(req);
  const data = z.object({ name: name("el nombre de tu negocio").optional(), holderName: z.string().trim().max(80).nullish() }).parse(req.body);
  res.json({ business: await prisma.business.update({ where: { id }, data }) });
});

accountRouter.get("/banks", (_req, res) => {
  res.json(banks.map(({ key, nombre, color, prioridad, pideUltimos4 }) => ({ key, nombre, color, prioridad, pideUltimos4 })));
});

accountRouter.get("/accounts", async (req, res) => {
  const { id } = sessionBusiness(req);
  res.json(await prisma.receivingAccount.findMany({ where: { businessId: id }, orderBy: { createdAt: "asc" } }));
});

accountRouter.post("/accounts", async (req, res) => {
  const { id } = sessionBusiness(req);
  const data = receivingAccount.parse(req.body);
  res.status(201).json(await prisma.receivingAccount.create({ data: { ...data, businessId: id } }));
});

accountRouter.delete("/accounts/:id", async (req, res) => {
  const { id } = sessionBusiness(req);
  const { count } = await prisma.receivingAccount.deleteMany({ where: { id: req.params.id, businessId: id } });
  if (!count) throw notFound("Esa cuenta ya no existe.");
  res.status(204).end();
});

accountRouter.get("/members", async (req, res) => {
  const { id } = sessionBusiness(req);
  res.json(await prisma.member.findMany({ where: { businessId: id }, orderBy: { createdAt: "asc" } }));
});

accountRouter.post("/members", async (req, res) => {
  const { id } = sessionBusiness(req);
  const data = z.object({ name: name("el nombre"), phone, role: z.enum(["OWNER", "CASHIER"]).default("CASHIER") }).parse(req.body);
  try {
    res.status(201).json(await prisma.member.create({ data: { ...data, businessId: id } }));
  } catch (err) {
    if (isPhoneTaken(err)) throw phoneTaken();
    throw err;
  }
});

accountRouter.patch("/members/:id", async (req, res) => {
  const { id } = sessionBusiness(req);
  const data = z.object({ name: name("el nombre").optional(), active: z.boolean().optional() }).parse(req.body);
  const member = await prisma.member.findFirst({ where: { id: req.params.id, businessId: id } });
  if (!member) throw notFound("Ese número ya no está en la lista.");
  res.json(await prisma.member.update({ where: { id: member.id }, data }));
});
