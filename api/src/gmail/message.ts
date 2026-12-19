import type { gmail_v1 } from "googleapis/build/src/apis/gmail/index.js";
import { convert } from "html-to-text";

export function header(message: gmail_v1.Schema$Message, name: string): string {
  return message.payload?.headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

/** Google comprobó que el correo no salió del dominio que dice el remitente. */
export const isSpoofed = (message: gmail_v1.Schema$Message) => /\bdmarc=fail\b/i.test(header(message, "Authentication-Results"));

function findPart(part: gmail_v1.Schema$MessagePart | undefined, mimeType: string): string | null {
  if (!part) return null;
  if (part.mimeType === mimeType && part.body?.data) return Buffer.from(part.body.data, "base64url").toString("utf8");
  for (const child of part.parts ?? []) {
    const found = findPart(child, mimeType);
    if (found) return found;
  }
  return null;
}

/** El texto del correo. Si el `text/plain` no trae ni una cifra («mira este correo en HTML»), vale el HTML. */
export function messageText(message: gmail_v1.Schema$Message): string {
  const plain = findPart(message.payload, "text/plain");
  if (plain && /\d/.test(plain)) return plain;
  const html = findPart(message.payload, "text/html");
  if (!html) return plain ?? "";
  return convert(html, {
    wordwrap: false,
    selectors: [
      { selector: "a", options: { ignoreHref: true } },
      { selector: "img", format: "skip" },
    ],
  });
}
