import { requireConfig } from "../config.js";

const KAPSO_API_BASE_URL = "https://api.kapso.ai/meta/whatsapp/v24.0";
const KAPSO_PLATFORM_URL = "https://api.kapso.ai/platform/v1";

/**
 * Destino de un mensaje: un celular (solo dígitos) va en `to`; un id de usuario de WhatsApp
 * (BSUID, p. ej. "CO.1709…", cuando la persona usa nombre de usuario y oculta su número) va en `recipient`.
 */
export function destination(address: string): { to: string } | { recipient: string } {
  return /^\d+$/.test(address) ? { to: address } : { recipient: address };
}

// Cliente mínimo de Kapso. Kapso hace de proxy de WhatsApp Cloud API:
// los cuerpos de los mensajes tienen el formato de Meta.

export class KapsoError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`Kapso respondió ${status}: ${body.slice(0, 300)}`);
  }
}

async function postMessage(payload: Record<string, unknown>): Promise<unknown> {
  const url = `${KAPSO_API_BASE_URL}/${requireConfig("KAPSO_PHONE_NUMBER_ID")}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "X-API-Key": requireConfig("KAPSO_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok) throw new KapsoError(res.status, text);
  return text ? JSON.parse(text) : null;
}

function context(replyTo?: string | null) {
  return replyTo ? { context: { message_id: replyTo } } : {};
}

const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1)}…`);

export function sendText(to: string, body: string, replyTo?: string | null) {
  return postMessage({
    recipient_type: "individual",
    ...destination(to),
    type: "text",
    ...context(replyTo),
    text: { body: clip(body, 4096), preview_url: false },
  });
}

export interface CtaCard {
  header: string;
  body: string;
  footer?: string;
  buttonText: string;
  url: string;
}

export function sendCtaUrl(to: string, card: CtaCard, replyTo?: string | null) {
  return postMessage({
    recipient_type: "individual",
    ...destination(to),
    type: "interactive",
    ...context(replyTo),
    interactive: {
      type: "cta_url",
      header: { type: "text", text: clip(card.header, 60) },
      body: { text: clip(card.body, 1024) },
      ...(card.footer ? { footer: { text: clip(card.footer, 60) } } : {}),
      action: {
        name: "cta_url",
        parameters: { display_text: clip(card.buttonText, 20), url: card.url },
      },
    },
  });
}

/** Botón nativo de WhatsApp para que la persona comparta su número con el bot. */
export function sendContactRequest(to: string, body: string, replyTo?: string | null) {
  return postMessage({
    recipient_type: "individual",
    ...destination(to),
    type: "interactive",
    ...context(replyTo),
    interactive: {
      type: "request_contact_info",
      body: { text: clip(body, 1024) },
      action: { name: "request_contact_info" },
    },
  });
}

/** Celular que Kapso ya conoce para un id de usuario de WhatsApp, o null. */
export async function lookupContactPhone(userId: string): Promise<string | null> {
  const res = await fetch(`${KAPSO_PLATFORM_URL}/whatsapp/contacts/${encodeURIComponent(userId)}`, {
    headers: { "X-API-Key": requireConfig("KAPSO_API_KEY") },
    signal: AbortSignal.timeout(5_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new KapsoError(res.status, await res.text().catch(() => ""));
  const json = (await res.json()) as { data?: { wa_id?: unknown } } & { wa_id?: unknown };
  const waId = json.data?.wa_id ?? json.wa_id;
  const digits = typeof waId === "string" ? waId.replace(/\D/g, "") : "";
  return digits || null;
}

/** Marca leído y muestra «escribiendo…» (se quita solo al responder o a los ~25 s). */
export function markReadAndTyping(waMessageId: string) {
  return postMessage({
    status: "read",
    message_id: waMessageId,
    typing_indicator: { type: "text" },
  });
}

export class MediaTooLargeError extends Error {}

/** Descarga la imagen de inmediato desde la URL de Kapso (tope de tiempo y tamaño). */
export async function downloadMedia(
  url: string,
  { timeoutMs = 8_000, maxBytes = 10 * 1024 * 1024 } = {},
): Promise<{ bytes: Buffer; contentType: string | null }> {
  const host = new URL(url).hostname;
  const headers: Record<string, string> =
    host === "kapso.ai" || host.endsWith(".kapso.ai") ? { "X-API-Key": requireConfig("KAPSO_API_KEY") } : {};

  const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new KapsoError(res.status, await res.text().catch(() => ""));

  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new MediaTooLargeError();

  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > maxBytes) throw new MediaTooLargeError();
  return { bytes, contentType: res.headers.get("content-type") };
}
