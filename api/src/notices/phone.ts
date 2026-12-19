import { createHash } from "node:crypto";
import { knownBanks, type Bank } from "../banks/catalog.js";
import { normalizeText, wordIndex } from "../lib/text.js";

const MINUTE_MS = 60_000;
const SLOT_MS = 3 * MINUTE_MS;

/** El banco que el texto nombra primero: «Bancolombia: recibiste de Nequi…» es de Bancolombia. */
function namedBank(text: string, among: Bank[], words: (b: Bank) => string[]): Bank | null {
  const normalized = normalizeText(text);
  let best: { bank: Bank; at: number } | null = null;
  for (const bank of among) {
    for (const word of words(bank)) {
      const at = wordIndex(normalized, word);
      if (at >= 0 && (!best || at < best.at)) best = { bank, at };
    }
  }
  return best?.bank ?? null;
}

/** Se busca entre todos, pero un banco apagado no cuenta: su aviso no puede pasar por el de otro. */
const active = (bank: Bank | null | undefined) => (bank?.activo ? bank.key : null);

/** Notificación: por el paquete de la app y, si no está en la lista, por el nombre de la app. */
export function bankForPush(app: string | undefined, sender: string): string | null {
  const byApp = app && knownBanks.find((b) => b.appsAndroid.includes(app));
  return active(byApp || namedBank(sender, knownBanks, (b) => [b.nombre, ...b.smsKeywords]));
}

/**
 * SMS: por el código corto; si lo comparten varios bancos, desempata el texto. Los
 * códigos cambian entre operadores, así que también vale la palabra del banco, pero
 * nunca desde un número de teléfono: cualquiera puede escribir «Nequi: recibiste…».
 */
export function bankForSms(sender: string, text: string): string | null {
  const owners = knownBanks.filter((b) => b.smsSenders.includes(sender.trim()));
  const words = (b: Bank) => [b.nombre, ...b.smsKeywords];
  if (owners.length) return active(namedBank(text, owners, words) ?? owners[0]);
  if (sender.replace(/\D/g, "").length >= 7) return null;
  return active(namedBank(text, knownBanks, words));
}

/** «credit» suelto dejaría pasar «crédito preaprobado»: solo cuenta lo acreditado. */
const MOVEMENT =
  /\$|plata|dinero|pesos|cop|abon|recib|lleg|envi|mand|transf|consign|deposit|pag|compra|retir|saldo|cobr|debit|acredit|bre-b|breb|llave|movimiento/;

/** ¿La notificación habla de plata que se movió? El «App:» del inicio no cuenta. */
export function looksLikeMovement(text: string, sender: string): boolean {
  const normalized = normalizeText(text);
  const prefix = `${normalizeText(sender)}:`;
  return MOVEMENT.test(normalized.startsWith(prefix) ? normalized.slice(prefix.length) : normalized);
}

/** La hora del celular solo si es creíble y de hace rato (un reintento sin señal); si no, ahora. */
export function phoneReceivedAt(value: string | undefined, now = new Date()): Date {
  const sent = value ? new Date(value) : now;
  const age = now.getTime() - sent.getTime();
  return age >= 2 * MINUTE_MS && age <= 7 * 24 * 60 * MINUTE_MS ? sent : now;
}

/** Id del aviso del celular: el texto y su franja de 3 minutos. `sameAs` son las franjas vecinas. */
export function phoneNoticeIds(text: string, receivedAt: Date): { providerId: string; sameAs: string[] } {
  const hash = createHash("sha256").update(text.replace(/\s+/g, " ").trim()).digest("hex").slice(0, 32);
  const slot = Math.floor(receivedAt.getTime() / SLOT_MS);
  return { providerId: `${hash}:${slot}`, sameAs: [`${hash}:${slot - 1}`, `${hash}:${slot + 1}`] };
}
