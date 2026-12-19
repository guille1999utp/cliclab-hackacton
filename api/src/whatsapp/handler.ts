import { processReceipt } from "../receipts/process.js";
import { findActiveMember, shouldNotifyUnregistered, type ActiveMember } from "./identify.js";
import { asksToVerify, isGreeting } from "./intents.js";
import { markReadAndTyping } from "./kapso.js";
import {
  askForPhoto,
  audioNotSupported,
  formatErrors,
  greeting,
  offTopic,
  unexpectedError,
  unregisteredNumber,
  type OutMessage,
} from "./messages.js";
import type { IncomingMessage } from "./normalize.js";
import { RecentSet } from "./recent-set.js";
import { reply } from "./send.js";

// GUIA-WHATSAPP §4: del mensaje normalizado a la respuesta.

const processedMessages = new RecentSet(500);

export async function handleIncoming(msg: IncomingMessage): Promise<void> {
  // 5. Kapso puede entregar dos veces el mismo mensaje
  if (processedMessages.seen(msg.waMessageId)) return;

  // 6. leído + «escribiendo…» (no bloquea)
  if (msg.type !== "reaction") {
    markReadAndTyping(msg.waMessageId).catch((err: Error) =>
      console.warn("[whatsapp] no se pudo marcar leído:", err.message),
    );
  }

  const send = (m: OutMessage) => reply(msg.from, m, msg.waMessageId);

  // 7. ¿quién escribe?
  const member = await findActiveMember(msg.from);
  if (!member) {
    if (shouldNotifyUnregistered(msg.from)) await send(unregisteredNumber());
    return;
  }

  // 8–9. ruta + respuesta
  try {
    await route(msg, member, send);
  } catch (err) {
    console.error(`[whatsapp] falló el mensaje ${msg.waMessageId}:`, err);
    if (msg.type === "image") {
      // Regla dura: si algo no se reconoce, nunca se responde como verificado.
      await send(unexpectedError()).catch(() => undefined);
    }
  }
}

async function route(
  msg: IncomingMessage,
  member: ActiveMember,
  send: (m: OutMessage) => Promise<void>,
): Promise<void> {
  switch (msg.type) {
    case "image":
      // JPG/PNG/WebP/HEIC se procesan; GIF y otros se rechazan mirando los bytes reales.
      return processReceipt({ member, msg, send });
    case "video":
      return send(formatErrors.gif());
    case "document":
      // PDF es extra: en el MVP también se rechaza.
      return send(formatErrors.document());
    case "audio":
      return send(audioNotSupported());
    case "text": {
      const text = msg.text ?? "";
      if (isGreeting(text)) return send(greeting(member.name, member.business.name));
      if (asksToVerify(text)) return send(askForPhoto(member.name));
      return send(offTopic());
    }
    case "reaction":
      return;
    default:
      return send(offTopic());
  }
}
