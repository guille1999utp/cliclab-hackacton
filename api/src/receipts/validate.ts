import { parseCop, toBogotaIso } from "../whatsapp/contracts.js";
import type { ImageProblem } from "../whatsapp/messages.js";
import { bankLabelFor, resolveBank } from "./bank-label.js";
import type { ReceiptReading } from "./extract.js";

// GUIA-WHATSAPP §5.2: validar lo leído, en este orden, y sacar los datos derivados.

export type Rejection =
  | { kind: "not_receipt"; whatISee: string | null }
  | { kind: "unreadable"; problem: ImageProblem | null }
  | { kind: "not_completed" }
  | { kind: "test_mode" }
  | { kind: "no_amount" };

export function validateReading(r: ReceiptReading): Rejection | null {
  if (r.isReceipt === false) return { kind: "not_receipt", whatISee: r.whatISee };
  if (r.readable === false || r.isReceipt === null) return { kind: "unreadable", problem: r.problem };
  if (r.completed === false) return { kind: "not_completed" };
  if (r.isTestMode) return { kind: "test_mode" };
  const amount = r.amountText ? parseCop(r.amountText) : null;
  if (amount === null || !(amount > 0)) return { kind: "no_amount" };
  return null;
}

export interface ReceiptData {
  amount: number;
  occurredAt: Date;
  minutePrecise: boolean;
  payerName: string | null;
  reference: string | null;
  bankLabel: string | null;
  destinationBank: string | null;
  destinationLast4: string | null;
  destinationText: string | null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;

function bogota(date: string, time: string): Date | null {
  const iso = toBogotaIso(date, time);
  return iso ? new Date(iso) : null;
}

/** Hora del pago: fecha+hora → exacta; solo fecha → 12:00; nada → llegada del mensaje. */
export function deriveOccurredAt(
  date: string | null,
  time: string | null,
  receivedAt: Date,
): { occurredAt: Date; minutePrecise: boolean } {
  const okDate = date && DATE_RE.test(date) ? date : null;
  const okTime = time && TIME_RE.test(time) ? time.padStart(5, "0") : null;
  if (okDate && okTime) {
    const d = bogota(okDate, okTime);
    if (d) return { occurredAt: d, minutePrecise: true };
  }
  if (okDate) {
    const d = bogota(okDate, "12:00");
    if (d) return { occurredAt: d, minutePrecise: false };
  }
  return { occurredAt: receivedAt, minutePrecise: false };
}

/** Nombre escrito por el cajero en el pie de foto: 3–60 caracteres, con letras y sin números. */
export function payerFromCaption(caption: string | null): string | null {
  const c = caption?.replace(/\s+/g, " ").trim();
  if (!c || c.length < 3 || c.length > 60) return null;
  if (/\d/.test(c) || !/\p{L}/u.test(c)) return null;
  return c;
}

/** *1234, ***1234, 300***1234 o «terminada en 1234». Un @alias, una cédula o un NIT no cuentan. */
export function destinationLast4(account: string | null): string | null {
  if (!account || account.includes("@")) return null;
  const a = account.trim();
  const ending = a.match(/termina(?:da|do)?\s+en\s+(\d{4})\b/i);
  if (ending) return ending[1] ?? null;
  const masked = a.match(/[*•xX]+\s*-?\s*(\d{4})\s*$/);
  if (masked) return masked[1] ?? null;
  return null;
}

export function deriveReceipt(
  r: ReceiptReading,
  ctx: { caption: string | null; receivedAt: Date },
): ReceiptData {
  const amount = parseCop(r.amountText ?? "") as number;
  const { occurredAt, minutePrecise } = deriveOccurredAt(r.date, r.time, ctx.receivedAt);
  const last4 = destinationLast4(r.destinationAccount);
  const destinationBank = resolveBank(r.destinationBank)?.nombre ?? r.destinationBank?.trim() ?? null;
  const destinationText =
    [destinationBank, last4 ? `terminada en ${last4}` : r.destinationAccount?.trim() || null]
      .filter(Boolean)
      .join(" ") || null;

  return {
    amount,
    occurredAt,
    minutePrecise,
    payerName: payerFromCaption(ctx.caption) ?? r.payerName?.trim() ?? null,
    reference: r.reference?.trim() || null,
    bankLabel: bankLabelFor(r.originBank),
    destinationBank,
    destinationLast4: last4,
    destinationText,
  };
}
