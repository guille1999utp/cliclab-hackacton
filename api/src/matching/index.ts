import type { Payment } from "@prisma/client";

/** Lo que se sabe de un comprobante al buscar su aviso del banco. */
export interface ReceiptMatchInput {
  amount: number;
  occurredAt: Date;
  reference: string | null;
  destinationLast4: string | null;
}

/** Lo que el bot le pega a un pago que ya había avisado el banco. */
export interface ReceiptData {
  receiptSha256: string;
  receiptPath: string | null;
  reportedByPhone: string;
  reportedByName: string | null;
  waMessageId: string;
  payerName: string | null;
  reference: string | null;
  destinationLast4: string | null;
  minutePrecise: boolean;
}

/** Pago PENDING/BANK de la misma plata (el aviso llegó antes que la foto). */
export async function findBankPaymentForReceipt(_businessId: string, _receipt: ReceiptMatchInput): Promise<Payment | null> {
  throw new Error("TODO: motor de cruce (Kevin)");
}

/** Le pega el comprobante a ese pago y lo deja VERIFIED. No emite evento. */
export async function verifyWithBankPayment(_bankPaymentId: string, _receipt: ReceiptData): Promise<Payment> {
  throw new Error("TODO: motor de cruce (Kevin)");
}

/** Busca un aviso UNMATCHED que cuadre; si lo hay, verifica. Devuelve el pago actualizado. No emite evento. */
export async function matchPayment(_paymentId: string): Promise<Payment> {
  throw new Error("TODO: motor de cruce (Kevin)");
}
