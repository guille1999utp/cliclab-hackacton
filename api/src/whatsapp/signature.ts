import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Kapso firma cada webhook con HMAC-SHA256 (hex, sin prefijo) del body CRUDO,
 * en la cabecera X-Webhook-Signature. Nunca se firma el JSON re-serializado.
 */
export function isValidKapsoSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const given = signatureHeader.trim().replace(/^sha256=/i, "").toLowerCase();
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given, "utf8"), Buffer.from(expected, "utf8"));
}
