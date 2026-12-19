import { lookupContactPhone } from "./kapso.js";
import type { IncomingMessage } from "./normalize.js";

// Si la persona usa nombre de usuario en WhatsApp, Meta oculta su número y solo manda
// su id de usuario (BSUID). Los miembros se registran por celular, así que hay que
// traducir el id a celular: primero en memoria, luego preguntándole a Kapso (que lo
// guarda cuando la persona comparte su número con el botón del bot).

const MAX_ENTRIES = 5_000;
const phoneByUserId = new Map<string, string>();

const userIdByPhone = new Map<string, string>();

export function rememberPhone(userId: string | null, phone: string | null): void {
  if (!userId || !phone) return;
  phoneByUserId.delete(userId);
  phoneByUserId.set(userId, phone);
  userIdByPhone.delete(phone);
  userIdByPhone.set(phone, userId);
  for (const map of [phoneByUserId, userIdByPhone]) {
    if (map.size <= MAX_ENTRIES) continue;
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

/**
 * A dónde mandar un aviso posterior (✅ Ya entró, ⚠️ No confirmado): al id de usuario
 * si lo conocemos (sirve aunque la persona oculte su número), si no al celular.
 */
export function addressForPhone(phone: string): string {
  return userIdByPhone.get(phone) ?? phone;
}

/** Celular de quien escribe, o null si sigue oculto. */
export async function resolvePhone(msg: IncomingMessage): Promise<string | null> {
  if (msg.from) {
    rememberPhone(msg.userId, msg.from);
    return msg.from;
  }
  if (msg.sharedPhone) {
    rememberPhone(msg.userId, msg.sharedPhone);
    return msg.sharedPhone;
  }
  if (!msg.userId) return null;

  const known = phoneByUserId.get(msg.userId);
  if (known) return known;

  try {
    const phone = await lookupContactPhone(msg.userId);
    rememberPhone(msg.userId, phone);
    return phone;
  } catch (err) {
    console.warn("[whatsapp] no pude consultar el contacto en Kapso:", (err as Error).message);
    return null;
  }
}

/** Para pruebas. */
export function forgetPhones(): void {
  phoneByUserId.clear();
  userIdByPhone.clear();
}
