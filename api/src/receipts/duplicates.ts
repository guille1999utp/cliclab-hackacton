import { prisma } from "../whatsapp/contracts.js";
import { normalizeText } from "../whatsapp/intents.js";
import { resolveBank } from "./bank-label.js";
import type { ReceiptData } from "./validate.js";

// GUIA-WHATSAPP §5.3. El duplicado no crea pago: crea un SuspiciousAttempt DUPLICATE.

const DAY_MS = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 60;
const SAME_PAYMENT_WINDOW_MS = 2 * 60 * 1000;

/** Mayúsculas, solo A-Z0-9, 4 caracteres o más. */
export function normalizeReference(ref: string | null | undefined): string | null {
  const r = ref?.toUpperCase().replace(/[^A-Z0-9]/g, "") ?? "";
  return r.length >= 4 ? r : null;
}

/**
 * Un pago PENDING/BANK sin comprobante nunca es «el original»:
 * ahí es donde se pega el comprobante (findBankPaymentForReceipt).
 */
const CAN_BE_ORIGINAL = { NOT: { origin: "BANK" as const, receiptSha256: null } };

export function findByExactFile(businessId: string, sha: string) {
  return prisma.payment.findFirst({ where: { businessId, receiptSha256: sha } });
}

type Found = NonNullable<Awaited<ReturnType<typeof findByExactFile>>>;

export interface DuplicateHit {
  match: "SAME_REFERENCE" | "SAME_PAYMENT";
  original: Found;
}

function tokens(name: string): string[] {
  return normalizeText(name)
    .split(" ")
    .filter((t) => t.length >= 3);
}

/** Dos nombres se contradicen si ninguna palabra de uno empieza como alguna del otro (los bancos enmascaran: «Car*** Pér***»). */
export function namesContradict(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.length === 0 || tb.length === 0) return false;
  return !ta.some((x) => tb.some((y) => x.startsWith(y) || y.startsWith(x)));
}

export function banksContradict(a: string | null, b: string | null): boolean {
  const ba = resolveBank(a);
  const bb = resolveBank(b);
  return !!ba && !!bb && ba.key !== bb.key;
}

export async function findDuplicate(businessId: string, r: ReceiptData): Promise<DuplicateHit | null> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * DAY_MS);
  const ref = normalizeReference(r.reference);

  if (ref) {
    const withRef = await prisma.payment.findMany({
      where: { businessId, createdAt: { gte: since }, reference: { not: null }, ...CAN_BE_ORIGINAL },
      orderBy: { createdAt: "asc" },
      take: 5_000,
    });
    const hit = withRef.find((p) => normalizeReference(p.reference) === ref);
    if (hit) return { match: "SAME_REFERENCE", original: hit };
  }

  if (!r.minutePrecise) return null;

  const candidates = await prisma.payment.findMany({
    where: {
      businessId,
      amount: r.amount,
      minutePrecise: true,
      occurredAt: {
        gte: new Date(r.occurredAt.getTime() - SAME_PAYMENT_WINDOW_MS),
        lte: new Date(r.occurredAt.getTime() + SAME_PAYMENT_WINDOW_MS),
      },
      ...CAN_BE_ORIGINAL,
    },
    orderBy: { createdAt: "asc" },
    take: 20,
  });

  for (const p of candidates) {
    const otherRef = normalizeReference(p.reference);
    // Dos referencias distintas = dos pagos distintos, ninguna otra regla los junta.
    if (ref && otherRef && ref !== otherRef) continue;
    if (namesContradict(r.payerName, p.payerName)) continue;
    if (banksContradict(r.bankLabel, p.bankLabel)) continue;
    return { match: "SAME_PAYMENT", original: p };
  }
  return null;
}
