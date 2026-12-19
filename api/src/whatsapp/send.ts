import { sendCtaUrl, sendText } from "./kapso.js";
import { cardAsText, type OutMessage } from "./messages.js";

/** Envía en hilo. Si la tarjeta falla (p. ej. URL no aceptada), manda lo mismo como texto. */
export async function reply(to: string, msg: OutMessage, replyTo?: string | null): Promise<void> {
  if (msg.kind === "text") {
    await sendText(to, msg.text, replyTo);
    return;
  }
  try {
    await sendCtaUrl(
      to,
      {
        header: msg.header,
        body: msg.body,
        footer: msg.footer,
        buttonText: msg.button.text,
        url: msg.button.url,
      },
      replyTo,
    );
  } catch (err) {
    console.warn("[whatsapp] la tarjeta falló, mando texto:", (err as Error).message);
    await sendText(to, cardAsText(msg), replyTo);
  }
}
