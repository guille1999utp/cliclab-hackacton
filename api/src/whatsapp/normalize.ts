// Convierte el webhook de Kapso (payload v2, con o sin lote) en mensajes planos.

export type WaType =
  | "image"
  | "video"
  | "document"
  | "audio"
  | "text"
  | "sticker"
  | "contacts"
  | "location"
  | "reaction"
  | "interactive"
  | "other";

export interface IncomingMessage {
  /** Solo dígitos, sin "+": 573001234567 */
  from: string;
  type: WaType;
  waMessageId: string;
  /** URL de Kapso (no la de Meta, que vence rápido) */
  mediaUrl: string | null;
  mimeType: string | null;
  caption: string | null;
  text: string | null;
  /** Nombre del perfil de WhatsApp. NO usarlo para saludar. */
  profileName: string | null;
  receivedAt: Date;
}

const KNOWN_TYPES: WaType[] = [
  "image",
  "video",
  "document",
  "audio",
  "text",
  "sticker",
  "contacts",
  "location",
  "reaction",
  "interactive",
];

type Json = Record<string, any>;

function isObject(v: unknown): v is Json {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

/**
 * Devuelve solo los mensajes ENTRANTES de "mensaje recibido".
 * Guarda anti-bucle: sin dirección "inbound" explícita, el mensaje se descarta.
 */
export function normalizeWebhook(body: unknown, eventHeader?: string): IncomingMessage[] {
  if (!isObject(body)) return [];

  const event = eventHeader ?? str(body.type) ?? str(body.event);
  if (event && event !== "whatsapp.message.received") return [];

  const items: unknown[] =
    body.batch === true && Array.isArray(body.data) ? body.data : [body];

  const out: IncomingMessage[] = [];
  for (const item of items) {
    const msg = normalizeItem(item);
    if (msg) out.push(msg);
  }
  return out;
}

function normalizeItem(item: unknown): IncomingMessage | null {
  if (!isObject(item) || !isObject(item.message)) return null;
  const m = item.message;
  const kapso: Json = isObject(m.kapso) ? m.kapso : {};

  if (kapso.direction !== "inbound") return null;

  const waMessageId = str(m.id);
  const from = (str(m.from) ?? "").replace(/\D/g, "");
  if (!waMessageId || !from) return null;

  const rawType = str(m.type) ?? "other";
  const type: WaType = (KNOWN_TYPES as string[]).includes(rawType)
    ? (rawType as WaType)
    : "other";

  const typed: Json = isObject(m[rawType]) ? m[rawType] : {};
  const mediaData: Json = isObject(kapso.media_data) ? kapso.media_data : {};
  const typeData: Json = isObject(kapso.message_type_data) ? kapso.message_type_data : {};

  const seconds = Number(m.timestamp);
  const receivedAt =
    Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000) : new Date();

  const conversation: Json = isObject(item.conversation) ? item.conversation : {};

  return {
    from,
    type,
    waMessageId,
    mediaUrl: str(kapso.media_url) ?? str(mediaData.url),
    mimeType: str(mediaData.content_type) ?? str(typed.mime_type),
    caption: str(typed.caption) ?? str(typeData.caption),
    text: type === "text" ? str(isObject(m.text) ? m.text.body : null) : null,
    profileName: str(conversation.contact_name),
    receivedAt,
  };
}
