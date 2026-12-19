import type { ActiveMember } from "../whatsapp/identify.js";
import { downloadMedia } from "../whatsapp/kapso.js";
import { claimNotification, trackPendingSend } from "../whatsapp/ledger.js";
import { duplicate, pending, receiptAttached, unexpectedError, verified, wrongDestination, type OutMessage } from "../whatsapp/messages.js";
import type { IncomingMessage } from "../whatsapp/normalize.js";
import { reviewReceipt } from "./review.js";
import { originalView, paymentView } from "./view.js";

// El comprobante que llega por WhatsApp: se descarga, se revisa (review.ts) y se contesta.

export interface ReceiptContext {
  member: ActiveMember;
  msg: IncomingMessage;
  send: (m: OutMessage) => Promise<void>;
}

export async function processReceipt({ member, msg, send }: ReceiptContext): Promise<void> {
  // 1. Descargar de una (tope 8 s y 10 MB)
  if (!msg.mediaUrl) return send(unexpectedError());
  const { bytes } = await downloadMedia(msg.mediaUrl, { timeoutMs: 8_000, maxBytes: 10 * 1024 * 1024 });

  const verdict = await reviewReceipt(
    { businessId: member.businessId, via: "WHATSAPP", name: member.name, phone: member.phone, waMessageId: msg.waMessageId },
    { bytes, caption: msg.caption, receivedAt: msg.receivedAt },
  );

  switch (verdict.kind) {
    case "rejected":
      return send(verdict.message);
    case "attached":
      return send(receiptAttached());
    case "duplicate":
      return send(duplicate(originalView(verdict.original), verdict.certain));
    case "wrong_destination":
      return send(wrongDestination(verdict.attemptId, verdict.destination, member.business.name, paymentView(verdict.receipt)));
    case "verified": {
      const { payment } = verdict;
      if (claimNotification(`verified:${payment.id}`)) await send(verified(payment.id, paymentView(payment), { imageNotSaved: !payment.receiptPath }));
      return;
    }
    case "pending": {
      const { payment } = verdict;
      const sending = send(pending(payment.id, paymentView(payment), { imageNotSaved: !payment.receiptPath }));
      trackPendingSend(payment.id, sending);
      await sending;
    }
  }
}
