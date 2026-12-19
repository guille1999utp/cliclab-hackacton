// Único punto de contacto con los módulos de Nicolás (PLAN.md §7.1).
// Si una ruta o un nombre cambia en su lado, se arregla aquí y en ningún otro archivo.
export { prisma } from "../db.js";
export { parseCop, formatCop } from "../lib/money.js";
export { toBogotaIso, formatBogota } from "../lib/time.js";
export { extractObject } from "../ai/client.js";
export { withBusinessLock } from "../matching/lock.js";
export {
  findBankPaymentForReceipt,
  verifyWithBankPayment,
  matchPayment,
} from "../matching/index.js";
export { events } from "../events.js";
