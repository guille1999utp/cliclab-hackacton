import { bogotaDay } from "../lib/time.js";

/** Lo que se compara entre un pago y un aviso del banco. */
export interface MoneyFacts {
  amount: number;
  occurredAt: Date;
  reference: string | null;
  last4: string | null;
}

const LATE_MARGIN_MS = 2 * 60_000;

/** Solo A-Z0-9 en mayúsculas. Con menos de 4 caracteres no identifica nada. */
export function normalizeReference(reference: string | null | undefined): string | null {
  const clean = (reference ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return clean.length >= 4 ? clean : null;
}

export function sameReference(a: string | null, b: string | null): boolean {
  const left = normalizeReference(a);
  return left !== null && left === normalizeReference(b);
}

/** Destinos que se contradicen. Con menos de 3 dígitos en alguno no se puede saber. */
function differentDestination(a: string | null, b: string | null): boolean {
  if (!a || !b || a.length < 3 || b.length < 3) return false;
  return !a.endsWith(b) && !b.endsWith(a);
}

/** Reglas base del cruce (guias/GUIA-API.md §8.1): devuelve el candidato de la misma plata o `null`. */
export function pickMatch<T extends MoneyFacts>(target: MoneyFacts, candidates: T[]): T | null {
  const day = bogotaDay(target.occurredAt);
  const reference = normalizeReference(target.reference);
  const valid = candidates.filter((c) => {
    const other = normalizeReference(c.reference);
    return (
      Math.round(c.amount * 100) === Math.round(target.amount * 100) &&
      bogotaDay(c.occurredAt) === day &&
      !(reference && other && reference !== other) &&
      !differentDestination(target.last4, c.last4)
    );
  });
  const distance = (c: T) => (sameReference(c.reference, target.reference) ? -1 : Math.abs(c.occurredAt.getTime() - target.occurredAt.getTime()));
  return valid.reduce<T | null>((best, c) => (best && distance(best) <= distance(c) ? best : c), null);
}

/**
 * ¿Un aviso puede ser el de un pago ya marcado «No encontrado»? Solo si la plata se
 * movió antes de marcarlo: si no, un comprobante falso de la mañana quedaría
 * confirmado con el pago de otro cliente por la tarde.
 */
export const couldBeLateNotice = (noticeAt: Date, markedAt: Date) => noticeAt.getTime() <= markedAt.getTime() + LATE_MARGIN_MS;
