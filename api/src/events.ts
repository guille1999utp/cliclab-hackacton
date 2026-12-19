import { EventEmitter } from "node:events";
import type { BankNotice, Payment, SuspiciousAttempt } from "@prisma/client";

/**
 * Eventos del motor hacia el bot. Solo los emite el camino que NO viene del bot
 * (job de Gmail, celular, barrido, aprobación en el panel). Ver guias/PLAN.md §7.1.
 */
interface EventMap {
  "payment.verified": [{ payment: Payment; via: "notice" | "manual" }];
  /** Entró plata, con o sin comprobante. Lo escucha el panel abierto, no el bot. */
  "notice.income": [{ notice: BankNotice; payment: Payment }];
  "payment.not_found": [{ payment: Payment; attempt: SuspiciousAttempt }];
}

export const events = new EventEmitter<EventMap>();
