import { randomBytes, randomInt } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { bankByKey, captureLists } from "../banks/catalog.js";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { HttpError, notFound } from "../lib/http-error.js";
import { hashToken, linkedDevice, requireDevice } from "../middleware/device.js";
import { sessionBusiness } from "../middleware/session.js";
import { ingestNotice } from "../notices/ingest.js";
import { bankForPush, bankForSms, looksLikeMovement, phoneNoticeIds, phoneReceivedAt } from "../notices/phone.js";

const CODE_TTL_MS = 10 * 60_000;

// ─── Desde el panel, con sesión ─────────────────────────────

export const devicesRouter = Router();

devicesRouter.get("/devices", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  res.json(
    await prisma.device.findMany({
      where: { businessId, revokedAt: null },
      select: { id: true, name: true, createdAt: true, lastEventAt: true, lastTestAt: true },
      orderBy: { createdAt: "asc" },
    }),
  );
});

devicesRouter.post("/devices/pairing-code", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const code = await freeCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  await prisma.$transaction([
    prisma.pairingCode.deleteMany({ where: { businessId, usedAt: null } }),
    prisma.pairingCode.create({ data: { businessId, code, expiresAt } }),
  ]);
  res.status(201).json({ code, expiresAt });
});

/** Un código que ningún negocio tenga activo: si no, el celular podría quedar en el negocio equivocado. */
async function freeCode(): Promise<string> {
  for (;;) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    if (!(await prisma.pairingCode.count({ where: { code, usedAt: null, expiresAt: { gt: new Date() } } }))) return code;
  }
}

devicesRouter.delete("/devices/:id", async (req, res) => {
  const { id: businessId } = sessionBusiness(req);
  const { count } = await prisma.device.updateMany({ where: { id: req.params.id, businessId, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!count) throw notFound("Ese celular ya no está vinculado.");
  res.status(204).end();
});

// ─── Desde la app Android, sin sesión del panel ─────────────

export const phoneRouter = Router();

const PAIR_ATTEMPTS = 5;
const PAIR_WINDOW_MS = 60_000;
const attempts = new Map<string, number[]>();

function limitPairing(ip: string): void {
  const since = Date.now() - PAIR_WINDOW_MS;
  for (const [key, times] of attempts) if ((times.at(-1) ?? 0) < since) attempts.delete(key);
  const recent = (attempts.get(ip) ?? []).filter((t) => t >= since);
  if (recent.length >= PAIR_ATTEMPTS) throw new HttpError(429, "TOO_MANY_ATTEMPTS", "Demasiados intentos. Espera un minuto.");
  attempts.set(ip, [...recent, Date.now()]);
}

const DEFAULT_NAME = "Celular Android";
const pairInput = z.object({
  code: z.string().catch(""),
  name: z
    .string()
    .transform((v) => v.trim().slice(0, 60) || DEFAULT_NAME)
    .catch(DEFAULT_NAME),
});

phoneRouter.post("/devices/pair", async (req, res) => {
  limitPairing(req.ip ?? "");
  const input = pairInput.parse(req.body ?? {});
  const token = `dv_${randomBytes(32).toString("base64url")}`;
  const business = await prisma.$transaction(async (tx) => {
    const pairing = await tx.pairingCode.findFirst({
      where: { code: input.code.replace(/\s/g, ""), usedAt: null, expiresAt: { gt: new Date() } },
      include: { business: { select: { id: true, name: true } } },
    });
    // La condición va también en el update: con el mismo código en dos celulares a la vez, solo entra uno.
    const used = pairing && (await tx.pairingCode.updateMany({ where: { id: pairing.id, usedAt: null }, data: { usedAt: new Date() } }));
    if (!pairing || !used?.count) throw new HttpError(400, "INVALID_CODE", "Ese código no sirve o ya venció. Pide uno nuevo en el panel.");
    await tx.device.create({ data: { businessId: pairing.business.id, name: input.name, tokenHash: hashToken(token) } });
    return pairing.business;
  });
  res.json({ deviceToken: token, business: { name: business.name }, webUrl: config.WEB_URL, capture: captureLists() });
});

phoneRouter.get("/devices/me", requireDevice, async (req, res) => {
  const device = linkedDevice(req);
  const last = await prisma.bankNotice.findFirst({
    where: { deviceId: device.id, isIncome: true },
    include: { payment: { select: { status: true, origin: true } } },
    orderBy: { receivedAt: "desc" },
  });
  res.json({
    business: { name: device.business.name },
    lastEventAt: device.lastEventAt,
    lastNotice: last && {
      amount: last.amount?.toNumber() ?? null,
      bankName: bankByKey(last.bankKey)?.nombre ?? null,
      receivedAt: last.receivedAt,
      paymentStatus: last.payment?.status ?? null,
      paymentOrigin: last.payment?.origin ?? null,
    },
    capture: captureLists(),
  });
});

phoneRouter.delete("/devices/me", requireDevice, async (req, res) => {
  await prisma.device.update({ where: { id: linkedDevice(req).id }, data: { revokedAt: new Date() } });
  res.status(204).end();
});

const phoneNotice = z.object({
  source: z.enum(["sms", "push", "test"]),
  sender: z.string().max(200).default(""),
  app: z.string().max(200).nullish(),
  text: z.string().max(2000).default(""),
  receivedAt: z.string().nullish(),
});

phoneRouter.post("/ingest/phone", requireDevice, async (req, res) => {
  const device = linkedDevice(req);
  const { source, sender, app, text, ...input } = phoneNotice.parse(req.body);
  if (source === "test") {
    await prisma.device.update({ where: { id: device.id }, data: { lastTestAt: new Date() } });
    res.json({ ok: true, test: true });
    return;
  }

  const bankKey = source === "push" ? bankForPush(app ?? undefined, sender) : bankForSms(sender, text);
  const ignore = (reason: "NOT_A_BANK" | "NOT_A_MOVEMENT" | "REPEATED") => {
    console.log(`[celular ${device.id}] ${source} ${bankKey ?? "sin banco"}: ${reason}`);
    res.json({ ok: true, ignored: reason });
  };
  if (!bankKey) return ignore("NOT_A_BANK");
  if (source === "push" && !looksLikeMovement(text, sender)) return ignore("NOT_A_MOVEMENT");

  const receivedAt = phoneReceivedAt(input.receivedAt ?? undefined);
  const { notice, outcome } = await ingestNotice({
    businessId: device.businessId,
    deviceId: device.id,
    channel: source === "push" ? "PUSH" : "SMS",
    ...phoneNoticeIds(text, receivedAt),
    bankKey,
    subject: null,
    body: text,
    receivedAt,
  });
  if (outcome === "REPEATED") return ignore("REPEATED");
  if (notice.isIncome) await prisma.device.update({ where: { id: device.id }, data: { lastEventAt: new Date() } });
  console.log(`[celular ${device.id}] ${source} ${bankKey}: ${outcome} (${notice.kind})`);
  res.json({ ok: true, noticeId: notice.id });
});
