import { prisma } from "../whatsapp/contracts.js";
import { entityForKey, resolveBank } from "./bank-label.js";
import type { ReceiptData } from "./validate.js";

// GUIA-WHATSAPP §5.4. Solo aplica si el negocio declaró cuentas.
// Ante la duda, no se acusa: una cuenta sin últimos 4 no contradice nada.

export function isWrongDestination(
  accounts: { bankKey: string; last4: string | null }[],
  r: Pick<ReceiptData, "destinationBank" | "destinationLast4">,
): boolean {
  if (accounts.length === 0) return false;

  const destBank = resolveBank(r.destinationBank);
  if (destBank && !accounts.some((a) => entityForKey(a.bankKey) === destBank.entity)) return true;

  if (r.destinationLast4) {
    const relevant = destBank
      ? accounts.filter((a) => entityForKey(a.bankKey) === destBank.entity)
      : accounts;
    if (relevant.length > 0 && relevant.every((a) => a.last4 && a.last4 !== r.destinationLast4)) return true;
  }
  return false;
}

/** Devuelve cómo nombrar el destino si es otra cuenta; null si está bien o no se sabe. */
export async function checkDestination(businessId: string, r: ReceiptData): Promise<string | null> {
  const accounts = await prisma.receivingAccount.findMany({
    where: { businessId },
    select: { bankKey: true, last4: true },
  });
  if (!isWrongDestination(accounts, r)) return null;
  return r.destinationText ?? "otra cuenta";
}
