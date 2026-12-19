import type { BankNotice, NoticeChannel, NoticeKind, Payment, Prisma } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { events } from "../events.js";
import { HttpError } from "../lib/http-error.js";
import { errorTag } from "../lib/text.js";
import { crossNotice } from "../matching/index.js";
import { withBusinessLock } from "../matching/lock.js";
import { normalizeReference } from "../matching/rules.js";
import { readNotice, type NoticeReading } from "./extract.js";
import { checkText } from "./guards.js";
import { findTimeText, reconcileAmount, resolveOccurredAt } from "./reconcile.js";

export interface NoticeInput {
  businessId: string;
  channel: NoticeChannel;
  providerId: string;
  /** Otros ids que serían este mismo aviso (las franjas vecinas del celular). */
  sameAs?: string[];
  bankKey: string | null;
  subject: string | null;
  body: string;
  receivedAt: Date;
  deviceId?: string;
}

export interface NoticeResult {
  notice: BankNotice;
  payment: Payment | null;
  /** REPEATED: ya estaba. MERGED: el mismo pago, avisado antes por otro canal. */
  outcome: "REPEATED" | "IGNORED" | "MERGED" | "MATCHED" | "CREATED";
}

const TWIN_WINDOW_MS = 10 * 60_000;

/** Lee un aviso del banco, lo guarda y lo cruza (guias/GUIA-API.md §7). */
export async function ingestNotice(input: NoticeInput): Promise<NoticeResult> {
  const { businessId, channel, providerId, sameAs = [], bankKey, subject, body, receivedAt, deviceId } = input;
  const ids = [providerId, ...sameAs];
  const existing = await prisma.bankNotice.findFirst({ where: { businessId, providerId: { in: ids } } });
  if (existing) return { notice: existing, payment: null, outcome: "REPEATED" };

  const base = { businessId, channel, providerId, bankKey, receivedAt, deviceId, excerpt: body.replace(/\s+/g, " ").trim().slice(0, 160) };
  const verdict = checkText({ subject, body, bankKey });
  if (verdict !== "INCOME" && verdict !== "UNKNOWN") return storeNotice({ ...base, isIncome: false, kind: verdict, extractedBy: "regex" }, ids);

  const fullText = `${subject ?? ""}\n${body}`;
  let reading: NoticeReading;
  let extractedBy = `ai:${config.AI_MODEL}`;
  try {
    reading = await readNotice({ subject, body, receivedAt });
  } catch (err) {
    console.error(`[avisos] la IA no respondió (${channel}, ${bankKey}): ${errorTag(err)}`);
    // El error de la IA trae el texto del aviso adentro: no sale de aquí.
    if (verdict !== "INCOME") throw new HttpError(503, "NOTICE_UNREADABLE", "No pudimos leer el aviso. Intenta otra vez.");
    reading = readWithoutAi(fullText);
    extractedBy = "regex";
  }

  const amount = reconcileAmount(reading.amountText, fullText);
  const stated = resolveOccurredAt(reading.occurredAtText, receivedAt);
  const fromPhone = channel === "SMS" || channel === "PUSH";
  return storeNotice(
    {
      ...base,
      isIncome: reading.kind === "INCOME_RECEIVED" && reading.isIncome && amount !== null,
      kind: reading.kind,
      amount,
      occurredAt: stated ?? (fromPhone ? null : receivedAt),
      occurredAtStated: stated !== null,
      payerName: clean(reading.payerName),
      reference: inText(clean(reading.reference), fullText),
      accountLast4: lastDigits(inText(reading.accountLast4, fullText)),
      extractedBy,
    },
    ids,
  );
}

/** Sin IA solo se confía en una frase clara de ingreso («recibiste $45.000»). */
const readWithoutAi = (text: string): NoticeReading => ({
  kind: "INCOME_RECEIVED" satisfies NoticeKind,
  isIncome: true,
  amountText: null,
  occurredAtText: findTimeText(text),
  payerName: null,
  reference: null,
  accountLast4: null,
  confidence: 0,
});

const clean = (value: string | null) => value?.trim().slice(0, 120) || null;

/** Una referencia o cuenta inventada impediría el cruce: solo vale si está en el texto. */
function inText(value: string | null, text: string): string | null {
  const compact = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return value && compact(value) && compact(text).includes(compact(value)) ? value : null;
}

const lastDigits = (value: string | null) => value?.replace(/\D/g, "").slice(-4) || null;

type NoticeData = Omit<Prisma.BankNoticeUncheckedCreateInput, "amount" | "receivedAt" | "occurredAt" | "status" | "paymentId"> & {
  amount?: number | null;
  receivedAt: Date;
  occurredAt?: Date | null;
};

/**
 * Guarda el aviso y lo cruza en una sola transacción: si algo falla no queda un
 * aviso a medias que la próxima vuelta daría por procesado.
 */
export async function storeNotice(data: NoticeData, ids = [data.providerId]): Promise<NoticeResult> {
  const { businessId } = data;
  const result = await withBusinessLock(businessId, () =>
    prisma.$transaction(
      async (tx): Promise<NoticeResult> => {
        // Otra vez, ya en la fila: dos celulares pueden mandar la misma notificación a la vez.
        const existing = await tx.bankNotice.findFirst({ where: { businessId, providerId: { in: ids } } });
        if (existing) return { notice: existing, payment: null, outcome: "REPEATED" };
        if (!data.isIncome || !data.amount) {
          const notice = await tx.bankNotice.create({ data: { ...data, status: "IGNORED" } });
          return { notice, payment: null, outcome: "IGNORED" };
        }
        const twin = await findTwin(tx, data);
        if (twin) {
          const notice = await tx.bankNotice.create({ data: { ...data, status: "IGNORED", paymentId: twin.paymentId } });
          return { notice, payment: twin.payment, outcome: "MERGED" };
        }
        const { payment, outcome } = await crossNotice(tx, {
          businessId,
          amount: data.amount,
          bankKey: data.bankKey ?? null,
          occurredAt: data.occurredAt ?? null,
          receivedAt: data.receivedAt,
          payerName: data.payerName ?? null,
          reference: normalizeReference(data.reference) ? (data.reference ?? null) : null,
          accountLast4: data.accountLast4 ?? null,
        });
        const notice = await tx.bankNotice.create({
          data: { ...data, status: outcome === "MATCHED" ? "MATCHED" : "UNMATCHED", paymentId: payment.id },
        });
        return { notice, payment, outcome };
      },
      { maxWait: 10_000, timeout: 20_000 },
    ),
  );
  if (result.outcome === "MATCHED" && result.payment) events.emit("payment.verified", { payment: result.payment, via: "notice" });
  if ((result.outcome === "MATCHED" || result.outcome === "CREATED") && result.payment) events.emit("notice.income", { notice: result.notice, payment: result.payment });
  return result;
}

/**
 * El mismo pago avisado por otro canal (SMS y notificación, o SMS y correo): mismo
 * banco y monto, a 10 minutos o menos. Cada aviso tiene un solo gemelo por canal:
 * si el pago ya recibió uno de este canal, el nuevo es otro pago por el mismo valor.
 */
function findTwin(tx: Prisma.TransactionClient, { businessId, channel, bankKey, amount, receivedAt }: NoticeData) {
  if (!bankKey || channel === "SIMULATED") return null;
  return tx.bankNotice.findFirst({
    where: {
      businessId,
      bankKey,
      amount,
      isIncome: true,
      status: { not: "IGNORED" },
      channel: { not: channel },
      receivedAt: { gte: new Date(receivedAt.getTime() - TWIN_WINDOW_MS), lte: new Date(receivedAt.getTime() + TWIN_WINDOW_MS) },
      payment: { notices: { none: { channel } } },
    },
    include: { payment: true },
    orderBy: { receivedAt: "asc" },
  });
}
