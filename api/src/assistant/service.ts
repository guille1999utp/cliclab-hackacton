import type { AssistantRole, Prisma } from "@prisma/client";
import { convertToModelMessages, createIdGenerator, generateText, isStepCount, type ModelMessage, pipeUIMessageStreamToResponse, streamText, toUIMessageStream, type UIMessage } from "ai";
import type { Response } from "express";
import { aiModel } from "../ai/client.js";
import { prisma } from "../db.js";
import { HttpError } from "../lib/http-error.js";
import { errorTag } from "../lib/text.js";
import { formatBogota } from "../lib/time.js";
import { applyApprovals, compactOld, denyPending, isPlainYes, pendingApprovals } from "./approvals.js";
import type { ToolContext } from "./define.js";
import { systemPrompt, TITLE_PROMPT } from "./prompt.js";
import { RECEIPT_PART, receiptForModel, type ReceiptPart } from "./receipt-part.js";
import { buildTools } from "./tools.js";

export const newMessageId = createIdGenerator({ prefix: "msg", size: 24 });

/** Pasos por turno: consultar, encadenar y responder. Más que esto es que se enredó. */
const MAX_STEPS = 8;
/** Lo que se le reenvía al modelo. El resto de la conversación sigue guardado. */
const MAX_HISTORY = 24;
const TURN_TIMEOUT_MS = 90_000;
const BROKEN = "No pude responder. Intenta otra vez en un momento.";

export type Turn = { message: { text: string; receipts: ReceiptPart[] }; retry?: boolean } | { approvals: { id: string; approved: boolean }[] };

const toUi = (m: { id: string; role: AssistantRole; parts: Prisma.JsonValue }): UIMessage => ({ id: m.id, role: m.role === "USER" ? "user" : "assistant", parts: m.parts as unknown as UIMessage["parts"] });

export async function loadHistory(chatId: string): Promise<UIMessage[]> {
  const rows = await prisma.assistantMessage.findMany({ where: { chatId }, orderBy: { createdAt: "asc" }, select: { id: true, role: true, parts: true } });
  return rows.map(toUi);
}

/** El chat, creado con su primer mensaje. Uno de otro negocio no existe. */
async function openChat(ctx: ToolContext, id: string, firstText: string | null) {
  const chat = await prisma.assistantChat.findUnique({ where: { id } });
  if (chat && chat.businessId === ctx.business.id) return { chat, isNew: false };
  if (chat || !firstText) throw new HttpError(404, "CHAT_NOT_FOUND", "Esa conversación ya no existe.");
  return { chat: await prisma.assistantChat.create({ data: { id, businessId: ctx.business.id, title: firstText.replace(/\s+/g, " ").slice(0, 60) } }), isNew: true };
}

/** Un turno: el historial lo pone el servidor y el navegador solo manda lo nuevo. */
export async function runTurn(ctx: ToolContext, chatId: string, turn: Turn, res: Response): Promise<void> {
  const first = "message" in turn ? turn.message.text || "Revisar un comprobante" : null;
  const { isNew } = await openChat(ctx, chatId, first);
  const history = isNew ? [] : await loadHistory(chatId);
  const waiting = pendingApprovals(history.at(-1));
  // Escribir «sí» con una tarjeta abierta es lo mismo que tocar el botón.
  if ("message" in turn && waiting.length && isPlainYes(turn.message.text)) turn = { approvals: waiting.map((id) => ({ id, approved: true })) };

  // Reintentar: si la pregunta alcanzó a guardarse, se responde esa y se bota la respuesta a medias.
  const asked = "message" in turn && turn.retry ? history.findLastIndex((m) => m.role === "user") : -1;

  let messages: UIMessage[];
  if (asked >= 0 && "message" in turn && sameText(history[asked]!, turn.message.text)) {
    messages = history.slice(0, asked + 1);
    await prisma.assistantMessage.deleteMany({ where: { id: { in: history.slice(asked + 1).map((m) => m.id) } } });
  } else if ("message" in turn) {
    const { text, receipts } = turn.message;
    const user: UIMessage = { id: newMessageId(), role: "user", parts: [...(text ? [{ type: "text" as const, text }] : []), ...receipts.map((data) => ({ type: RECEIPT_PART, data }) as const)] };
    const settled = denyPending(history);
    // Se guarda antes de responder: si algo falla, la pregunta no se pierde.
    await prisma.$transaction([
      ...(settled === history ? [] : [prisma.assistantMessage.update({ where: { id: settled.at(-1)!.id }, data: { parts: json(settled.at(-1)!.parts) } })]),
      prisma.assistantMessage.create({ data: { id: user.id, chatId, role: "USER", parts: json(user.parts) } }),
      prisma.assistantChat.update({ where: { id: chatId }, data: { lastMessageAt: new Date() } }),
    ]);
    messages = [...settled, user];
  } else {
    const settled = applyApprovals(history, turn.approvals);
    if (!settled) throw new HttpError(409, "APPROVAL_STALE", "Esa confirmación ya no está vigente. Pídelo otra vez.");
    // Queda contestada antes de ejecutarse: un doble toque no repite la acción.
    const last = settled.at(-1)!;
    const { count } = await prisma.assistantMessage.updateMany({ where: { id: last.id, parts: { equals: json(history.at(-1)!.parts) } }, data: { parts: json(last.parts) } });
    if (!count) throw new HttpError(409, "APPROVAL_STALE", "Esa confirmación ya se respondió.");
    messages = settled;
  }

  const resumed = messages.at(-1)!.role === "assistant" ? messages.at(-1)!.id : null;
  const { tools, approval } = buildTools(ctx);
  const stop = new AbortController();
  res.on("close", () => stop.abort());
  const usage = { inputTokens: 0, outputTokens: 0 };

  const result = streamText({
    model: aiModel(),
    system: systemPrompt(ctx),
    messages: withClock(await convertToModelMessages(compactOld(recent(messages)), { tools, convertDataPart: (part) => (part.type === RECEIPT_PART ? { type: "text", text: receiptForModel(part.data as ReceiptPart) } : undefined) })),
    tools,
    toolApproval: approval,
    stopWhen: isStepCount(MAX_STEPS),
    abortSignal: AbortSignal.any([stop.signal, AbortSignal.timeout(TURN_TIMEOUT_MS)]),
    maxOutputTokens: 2500,
    temperature: 0.2,
    maxRetries: 2,
    providerOptions: { google: { thinkingConfig: { thinkingLevel: "low" } } },
    onStepEnd: (step) => {
      usage.inputTokens += step.usage.inputTokens ?? 0;
      usage.outputTokens += step.usage.outputTokens ?? 0;
    },
    onError: ({ error }) => {
      if (!stop.signal.aborted) console.error(`[asistente] el modelo falló: ${errorTag(error)}`);
    },
  });

  if (isNew && first) void nameChat(chatId, first);

  pipeUIMessageStreamToResponse({
    response: res,
    // Sin esto, un proxy puede juntar toda la respuesta y mandarla al final.
    headers: { "X-Accel-Buffering": "no", "Cache-Control": "no-cache, no-transform" },
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      ...(resumed ? {} : { generateMessageId: newMessageId }),
      sendReasoning: false,
      onError: () => BROKEN,
      onEnd: async ({ messages: final }) => {
        const answer = final.at(-1);
        if (answer?.role !== "assistant" || !answer.parts.some((p) => p.type !== "step-start")) return;
        try {
          const parts = json(answer.parts);
          await prisma.$transaction([
            prisma.assistantMessage.upsert({
              where: { id: answer.id },
              create: { id: answer.id, chatId, role: "ASSISTANT", parts, ...usage },
              update: { parts, inputTokens: { increment: usage.inputTokens }, outputTokens: { increment: usage.outputTokens } },
            }),
            prisma.assistantChat.update({ where: { id: chatId }, data: { lastMessageAt: new Date() } }),
          ]);
        } catch (err) {
          console.error(`[asistente] no se guardó la respuesta: ${errorTag(err)}`);
        }
      },
    }),
  });
}

const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

const sameText = (message: UIMessage, text: string) => message.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("") === text;

/** Lo último de la conversación, empezando siempre por algo que dijo la persona. */
function recent(messages: UIMessage[]): UIMessage[] {
  const cut = messages.slice(-MAX_HISTORY);
  const from = cut.slice(Math.max(0, cut.findIndex((m) => m.role === "user")));
  // Una pregunta detenida queda sin respuesta: se marca para que el modelo no la conteste junto con la siguiente.
  return from.flatMap((m, i) => (m.role === "user" && from[i + 1]?.role === "user" ? [m, { id: `${m.id}-detenida`, role: "assistant" as const, parts: [{ type: "text" as const, text: "(La persona detuvo esta respuesta. No la retomes si no la vuelve a pedir.)" }] }] : [m]));
}

/** La hora va con el último mensaje y no en las instrucciones, para no dañar la caché del modelo. */
function withClock(messages: ModelMessage[]): ModelMessage[] {
  const index = messages.findLastIndex((m) => m.role === "user");
  const note = { type: "text" as const, text: `[Ahora: ${formatBogota(new Date())}]` };
  return messages.map((m, i) => (i === index && m.role === "user" ? { ...m, content: [...(typeof m.content === "string" ? [{ type: "text" as const, text: m.content }] : m.content), note] } : m));
}

/** Si falla, se queda con el primer mensaje de título. */
async function nameChat(chatId: string, text: string) {
  try {
    const { text: raw } = await generateText({ model: aiModel(), system: TITLE_PROMPT, prompt: text.slice(0, 500), maxOutputTokens: 200, temperature: 0.2, maxRetries: 0, abortSignal: AbortSignal.timeout(15_000), providerOptions: { google: { thinkingConfig: { thinkingLevel: "minimal" } } } });
    const title = raw.replace(/["'«»“”*\n]/g, " ").replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim().slice(0, 60);
    if (title) await prisma.assistantChat.update({ where: { id: chatId }, data: { title } });
  } catch (err) {
    console.error(`[asistente] sin título: ${errorTag(err)}`);
  }
}
