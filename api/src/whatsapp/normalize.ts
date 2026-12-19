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
  /** Solo dígitos, sin "+": 573001234567. Vacío si la persona usa nombre de usuario y WhatsApp oculta su número. */
  from: string;
  /** Id de usuario de WhatsApp (BSUID, p. ej. "CO.1709…"). Llega aunque el número venga oculto. */
  userId: string | null;
  /** Celular que la persona compartió con el botón «Compartir número» (mensaje de tipo contacts). */
  sharedPhone: string | null;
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
  const userId = str(m.from_user_id) ?? str(kapso.business_scoped_user_id);
  if (!waMessageId || (!from && !userId)) return null;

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
    userId,
    sharedPhone: type === "contacts" ? sharedPhoneFrom(m.contacts) : null,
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

/** Solo cuenta el contacto que llega por el botón del bot (origin "contact_request"), no uno reenviado. */
function sharedPhoneFrom(contacts: unknown): string | null {
  if (!Array.isArray(contacts)) return null;
  for (const c of contacts) {
    if (!isObject(c) || c.origin !== "contact_request" || !Array.isArray(c.phones)) continue;
    for (const p of c.phones) {
      if (!isObject(p)) continue;
      const digits = (str(p.wa_id) ?? str(p.phone) ?? "").replace(/\D/g, "");
      if (digits) return digits;
    }
  }
  return null;
}
