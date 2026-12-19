import { paymentView } from "../receipts/view.js";
import { events, prisma } from "./contracts.js";
import { addressForPhone } from "./identity.js";
import { claimNotification, waitPendingSend } from "./ledger.js";
import { alreadyEntered, notConfirmed, verified } from "./messages.js";
import { reply } from "./send.js";

// GUIA-WHATSAPP §6.5: lo que el bot escribe después, cuando el banco confirma o vence la espera.
// Solo si el pago lo reportó alguien por WhatsApp Y ese alguien recibió el ⏳ (pendingNotifiedAt).

let registered = false;

/** Llamar una vez al arrancar (index.ts). */
export function registerBotNotifications(): void {
  if (registered) return;
  registered = true;

  events.on("payment.verified", (e: { payment: { id: string }; via: "notice" | "manual" }) => {
    void onVerified(e.payment.id, e.via).catch((err) => console.error("[whatsapp] aviso «ya entró» falló:", err));
  });
  events.on("payment.not_found", (e: { payment: { id: string } }) => {
    void onNotFound(e.payment.id).catch((err) => console.error("[whatsapp] aviso «no confirmado» falló:", err));
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loadWaiting(paymentId: string) {
  const p = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!p || !p.reportedByPhone || !p.pendingNotifiedAt) return null;
  return p as typeof p & { reportedByPhone: string };
}

async function onVerified(paymentId: string, via: "notice" | "manual"): Promise<void> {
  // Que el ⏳ salga primero si se está enviando justo ahora.
  await sleep(1_000);
  await waitPendingSend(paymentId);

  const p = await loadWaiting(paymentId);
  if (!p || p.status !== "VERIFIED") return;
  if (!claimNotification(`verified:${p.id}`)) return;

  // Nunca decir «el banco confirmó» si fue una aprobación a mano.
  const msg = via === "manual" ? verified(p.id, paymentView(p), { manual: true }) : alreadyEntered(p.id, paymentView(p));
  await reply(addressForPhone(p.reportedByPhone), msg, p.waMessageId);
}

async function onNotFound(paymentId: string): Promise<void> {
  await waitPendingSend(paymentId);
  const p = await loadWaiting(paymentId);
  if (!p || p.status !== "NOT_FOUND") return;
  if (!claimNotification(`not_found:${p.id}`)) return;
  await reply(addressForPhone(p.reportedByPhone), notConfirmed(p.id, paymentView(p)), p.waMessageId);
}
