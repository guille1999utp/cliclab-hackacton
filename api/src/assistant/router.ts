import { raw, type Request, Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, notFound } from "../lib/http-error.js";
import { sessionBusiness, sessionUser } from "../middleware/session.js";
import { readReceiptPart, receiptInput } from "./receipt-part.js";
import { loadHistory, runTurn } from "./service.js";
import { transcribe } from "./transcribe.js";

/** El asistente del dueño: conversaciones guardadas y un chat que responde en vivo. */
export const assistantRouter = Router();

const chatId = z.uuid("Esa conversación no existe.");

async function ownChat(req: Request) {
  const chat = await prisma.assistantChat.findFirst({ where: { id: String(req.params.id), businessId: sessionBusiness(req).id } });
  if (!chat) throw notFound("Esa conversación ya no existe.");
  return chat;
}

assistantRouter.get("/assistant/chats", async (req, res) => {
  const data = await prisma.assistantChat.findMany({
    where: { businessId: sessionBusiness(req).id },
    orderBy: { lastMessageAt: "desc" },
    take: 60,
    select: { id: true, title: true, lastMessageAt: true },
  });
  res.json({ data });
});

assistantRouter.get("/assistant/chats/:id", async (req, res) => {
  const { id, title } = await ownChat(req);
  const rated = await prisma.assistantMessage.findMany({ where: { chatId: id, helpful: { not: null } }, select: { id: true, helpful: true } });
  res.json({ id, title, messages: await loadHistory(id), helpful: Object.fromEntries(rated.map((m) => [m.id, m.helpful])) });
});

assistantRouter.patch("/assistant/chats/:id", async (req, res) => {
  const { title } = z.object({ title: z.string().trim().min(1, "Escribe un nombre.").max(60, "Máximo 60 caracteres.") }).parse(req.body);
  const { id } = await ownChat(req);
  res.json(await prisma.assistantChat.update({ where: { id }, data: { title }, select: { id: true, title: true, lastMessageAt: true } }));
});

assistantRouter.delete("/assistant/chats/:id", async (req, res) => {
  const { id } = await ownChat(req);
  await prisma.assistantChat.delete({ where: { id } });
  res.status(204).end();
});

assistantRouter.put("/assistant/messages/:id/helpful", async (req, res) => {
  const { helpful } = z.object({ helpful: z.boolean().nullable() }).parse(req.body);
  const { count } = await prisma.assistantMessage.updateMany({ where: { id: req.params.id, role: "ASSISTANT", chat: { businessId: sessionBusiness(req).id } }, data: { helpful } });
  if (!count) throw notFound("Esa respuesta ya no existe.");
  res.status(204).end();
});

const turn = z.union([
  z.object({ approvals: z.array(z.object({ id: z.string().max(100), approved: z.boolean() })).min(1).max(20) }),
  z.object({ message: z.object({ text: z.string().trim().max(4000, "Ese mensaje es muy largo."), receipts: z.array(receiptInput).max(5).default([]) }).refine((m) => m.text || m.receipts.length, "Escribe algo."), retry: z.boolean().default(false) }),
]);

const PER_MINUTE = 15;
const recent = new Map<string, number[]>();

/** Un tope por negocio: cada turno cuesta, y nadie escribe quince mensajes por minuto. */
function throttle(businessId: string) {
  const since = Date.now() - 60_000;
  const hits = (recent.get(businessId) ?? []).filter((t) => t > since);
  if (hits.length >= PER_MINUTE) throw new HttpError(429, "TOO_MANY_MESSAGES", "Vas muy rápido. Espera unos segundos.");
  recent.set(businessId, [...hits, Date.now()]);
}

/** Responde en streaming, con el formato del AI SDK (`useChat`). */
assistantRouter.post("/assistant/chats/:id/messages", async (req, res) => {
  const business = sessionBusiness(req);
  const id = chatId.parse(req.params.id);
  const input = turn.parse(req.body);
  throttle(business.id);
  const ctx = { business, user: sessionUser(req) };
  if (!("message" in input)) return runTurn(ctx, id, input, res);
  const receipts = await Promise.all(input.message.receipts.map((r) => readReceiptPart(business.id, r)));
  return runTurn(ctx, id, { message: { text: input.message.text, receipts }, retry: input.retry }, res);
});

/** Nota de voz (WAV) a texto. El audio no se guarda. */
assistantRouter.post("/assistant/transcribe", raw({ type: "audio/*", limit: "4mb" }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length < 2000) throw new HttpError(400, "EMPTY_AUDIO", "No alcanzamos a oír nada. Graba otra vez.");
  throttle(`voz:${sessionBusiness(req).id}`);
  let text: string;
  try {
    text = await transcribe(req.body, req.headers["content-type"]?.split(";")[0] ?? "audio/wav");
  } catch {
    throw new HttpError(502, "TRANSCRIBE_FAILED", "No pudimos pasar tu voz a texto. Intenta otra vez.");
  }
  if (!text) throw new HttpError(422, "NO_SPEECH", "No oímos que hablaras. Revisa el micrófono y graba otra vez.");
  res.json({ text });
});
