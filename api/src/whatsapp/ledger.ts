import { RecentSet } from "./recent-set.js";

// Evita que el cajero reciba dos veces el mismo veredicto (el ✅ del bot y el «Ya entró» del evento)
// y que el «Ya entró» llegue antes que el ⏳. Todo vive en el mismo proceso.

const sent = new RecentSet(5_000);
const pendingSends = new Map<string, Promise<unknown>>();

/** true la primera vez para esa clave; después, false. Sincrónico: no hay carreras. */
export function claimNotification(key: string): boolean {
  return !sent.seen(key);
}

/** El bot registra aquí el envío del ⏳ mientras sucede. */
export function trackPendingSend(paymentId: string, sending: Promise<unknown>): void {
  const settled = sending.catch(() => undefined);
  pendingSends.set(paymentId, settled);
  void settled.then(() => {
    if (pendingSends.get(paymentId) === settled) pendingSends.delete(paymentId);
  });
}

/** Los avisos por evento esperan a que el ⏳ ya se haya enviado. */
export async function waitPendingSend(paymentId: string): Promise<void> {
  await pendingSends.get(paymentId);
}
