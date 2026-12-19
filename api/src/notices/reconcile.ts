import { parseCop } from "../lib/money.js";
import { bogotaDay } from "../lib/time.js";

const NUMBER = String.raw`\d(?:[\d.,']*\d)?`;
/** De más a menos seguro, para cuando el monto de la IA no está en el texto. */
const AMOUNT_HINTS = [
  new RegExp(String.raw`(?:\$|\bCOP\b)\s*(${NUMBER})`, "i"),
  new RegExp(String.raw`(?:recibiste|te enviaron|por valor de)\s*:?\s*(${NUMBER})`, "i"),
  /(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)(?![\d.,]*\d)/,
];

/** El monto de la IA solo vale si está en el texto; si no, se busca ahí (§7.3). */
export function reconcileAmount(aiText: string | null, fullText: string): number | null {
  const amount = parseCop(aiText);
  if (amount !== null && (fullText.match(new RegExp(NUMBER, "g")) ?? []).some((n) => parseCop(n) === amount)) return amount;
  for (const hint of AMOUNT_HINTS) {
    const found = parseCop(fullText.match(hint)?.[1]);
    if (found !== null) return found;
  }
  return null;
}

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const CLOCK = /(?<![\d:])(\d{1,2}):([0-5]\d)(?::([0-5]\d))?(?![\d:])\s*(?:([ap])\.?\s?m\b)?/i;

/**
 * Hora del movimiento (§7.4). Los bancos la escriben sin a. m./p. m., así que se
 * prueban las dos, hoy y ayer, y gana la más cercana a la llegada sin pasarse más
 * de 15 minutos. `null` si el texto no trae hora.
 */
export function resolveOccurredAt(timeText: string | null, receivedAt: Date): Date | null {
  const clock = timeText?.match(CLOCK);
  if (!clock) return null;
  const hour = Number(clock[1]);
  if (hour > 23) return null;
  const meridiem = hour >= 1 && hour <= 12 ? clock[4]?.toLowerCase() : undefined;
  const hours =
    meridiem === "a" ? [hour % 12] : meridiem === "p" ? [(hour % 12) + 12] : hour >= 1 && hour <= 12 ? [hour % 12, (hour % 12) + 12] : [hour];

  const midnight = new Date(`${bogotaDay(receivedAt)}T00:00:00-05:00`).getTime();
  const rest = Number(clock[2]) * MINUTE_MS + Number(clock[3] ?? 0) * 1000;
  const arrival = receivedAt.getTime();
  const best = [midnight, midnight - DAY_MS]
    .flatMap((day) => hours.map((h) => day + h * 60 * MINUTE_MS + rest))
    .filter((t) => t <= arrival + 15 * MINUTE_MS)
    .sort((a, b) => Math.abs(arrival - a) - Math.abs(arrival - b))[0];
  return best === undefined ? null : new Date(best);
}

/** «a las 3:42», «hora: 15:42», «19/12/2026 15:42»: la hora del movimiento cuando no hay IA que la señale. */
export function findTimeText(text: string): string | null {
  return text.match(/(?:a las|hora:?|\d{4},?)\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?\s?m\b)?)/i)?.[1] ?? null;
}
