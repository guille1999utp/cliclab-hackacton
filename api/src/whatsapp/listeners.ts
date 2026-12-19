import { registerBotNotifications } from "./notifications.js";

/** Suscribe el bot a `events` para mandar «✅ Ya entró» y «⚠️ Pago no confirmado» (Guillermo). */
export function startWhatsappListeners(): void {
  registerBotNotifications();
}
