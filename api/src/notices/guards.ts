import type { NoticeKind } from "@prisma/client";
import { normalizeText } from "../lib/text.js";

/** `INCOME` y `UNKNOWN` siguen a la IA; lo demás se descarta sin llamarla. */
export type GuardVerdict = "INCOME" | "UNKNOWN" | Exclude<NoticeKind, "INCOME_RECEIVED" | "OTHER">;

const STATEMENT_SUBJECT = /\b(extractos?|estado de cuenta|pago minimo|fecha limite|recordatorio|vencimiento|en mora|cuota de manejo)\b/;
const OUTGOING =
  /\b(enviaste|transferiste|pagaste|compraste|retiraste|(realizaste|hiciste) (un|una) (pago|transferencia|envio|compra|retiro)|envio de plata exitoso)\b/;
/** Solas no bastan: también salen en el pie de un correo de abono. */
const OUTGOING_NOUN = /\b(compra|retiro)\b/;
const INCOME =
  /\b(recibiste|has recibido|te (enviaron|envio|llego|llegaron|transfirieron|transfirio|consignaron|consigno|pagaron)|abono (a|en) tu cuenta|consignacion recibida|transferencia recibida)\b/;
const SECURITY = /\b(codigo de (seguridad|verificacion|acceso)|clave (dinamica|temporal)|tu clave es|cambio de clave|otp|inicio de sesion|iniciaste sesion)\b/;
const MARKETING = /\b(promocion(es)?|ofertas?|descuentos?|cupo|preaprobado)\b/;
/** Habla de un abono sin una frase clara: que decida la IA aunque el pie mencione claves u ofertas. */
const MAYBE_INCOME = /\b(abono|abonaron|consignacion|deposito|transferencia)\b/;
/** Las pasarelas le avisan una venta al comercio: «compra» y «pago aprobado» son plata que entra. */
const GATEWAYS = new Set(["WOMPI", "BOLD"]);

/** Guardas de texto (guias/GUIA-API.md §7.2), en ese orden. */
export function checkText({ subject, body, bankKey }: { subject: string | null; body: string; bankKey: string | null }): GuardVerdict {
  const title = normalizeText(subject ?? "");
  const text = `${title} ${normalizeText(body)}`;
  const income = INCOME.test(text);
  if (STATEMENT_SUBJECT.test(title)) return "STATEMENT_OR_BILL";
  if (OUTGOING.test(text)) return "OUTGOING";
  if (income) return "INCOME";
  if (GATEWAYS.has(bankKey ?? "")) return "UNKNOWN";
  if (OUTGOING_NOUN.test(text)) return "OUTGOING";
  if (MAYBE_INCOME.test(text)) return "UNKNOWN";
  if (SECURITY.test(text) || /\bclave\b/.test(title)) return "SECURITY_OR_CODE";
  if (MARKETING.test(text)) return "MARKETING";
  return "UNKNOWN";
}
