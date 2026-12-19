import type { Payment } from "@prisma/client";
import type { ReceiptData as EngineReceiptData } from "../matching/index.js";
import { findBankPaymentForReceipt, matchPayment, prisma, verifyWithBankPayment, withBusinessLock } from "../whatsapp/contracts.js";
import { formatErrors, readingErrors, type OutMessage } from "../whatsapp/messages.js";
import { checkDestination } from "./destination.js";
import { findByExactFile, findDuplicate } from "./duplicates.js";
import { readReceipt } from "./extract.js";
import { imageForAi, sha256, sniffImage, storableImage, UnsupportedImageError, type ImageKind } from "./image.js";
import { reasons } from "./reasons.js";
import { receiptObjectPath, uploadReceipt } from "./storage.js";
import { deriveReceipt, validateReading, type ReceiptData, type Rejection } from "./validate.js";

// GUIA-WHATSAPP §5: de la imagen al veredicto. Lo usan el bot y el panel: una foto
// se revisa igual sin importar por dónde llegó.

/** Quién manda la foto. Desde el panel no hay teléfono ni mensaje de WhatsApp. */
export interface Reporter {
  businessId: string;
  via: "WHATSAPP" | "PANEL";
  name: string | null;
  phone: string | null;
  waMessageId: string | null;
}

export interface ReceiptImage {
  bytes: Buffer;
  caption: string | null;
  receivedAt: Date;
}

export type Verdict =
  /** No se pudo usar la imagen: el mensaje dice por qué. */
  | { kind: "rejected"; message: OutMessage }
  /** El pago ya tenía comprobante pero sin foto: esta la completa. */
  | { kind: "attached"; payment: Payment }
  | { kind: "duplicate"; original: Payment; certain: boolean }
  | { kind: "wrong_destination"; attemptId: string; destination: string; receipt: ReceiptData }
  | { kind: "verified"; payment: Payment }
  | { kind: "pending"; payment: Payment };

const TWO_MIN_MS = 2 * 60 * 1000;
const channelOf = (reporter: Reporter) => (reporter.via === "WHATSAPP" ? "WHATSAPP" : "ENGINE");

function rejectionMessage(r: Rejection): OutMessage {
  switch (r.kind) {
    case "not_receipt":
      return readingErrors.notReceipt(r.whatISee);
    case "unreadable":
      return readingErrors.unreadable(r.problem);
    case "not_completed":
      return readingErrors.notCompleted();
    case "test_mode":
      return readingErrors.testMode();
    case "no_amount":
      return readingErrors.noAmount();
  }
}

export async function reviewReceipt(reporter: Reporter, { bytes, caption, receivedAt }: ReceiptImage): Promise<Verdict> {
  const { businessId } = reporter;
  const kind = sniffImage(bytes);
  if (kind === "gif") return { kind: "rejected", message: formatErrors.gif() };
  if (kind === "unknown") return { kind: "rejected", message: formatErrors.unknown() };

  // 2–3. Mismo archivo → duplicado seguro, sin llamar a la IA
  const sha = sha256(bytes);
  const exact = await findByExactFile(businessId, sha);
  if (exact) return handleExactFile(reporter, exact, bytes, kind, sha);

  // 4–5. Leer con IA y validar
  let storable: Awaited<ReturnType<typeof storableImage>>;
  try {
    storable = await storableImage(bytes, kind);
  } catch (err) {
    if (err instanceof UnsupportedImageError) return { kind: "rejected", message: formatErrors.unknown() };
    throw err;
  }
  const reading = await readReceipt(await imageForAi(storable.bytes));
  const rejection = validateReading(reading);
  if (rejection) return { kind: "rejected", message: rejectionMessage(rejection) };
  const receipt = deriveReceipt(reading, { caption, receivedAt });

  // 8 (adelantado): guardar la imagen. Si falla, el pago se registra igual.
  const objectPath = receiptObjectPath(businessId, sha, storable.ext);
  const receiptPath = await uploadReceipt(objectPath, storable.bytes, storable.mimeType).then(
    () => objectPath,
    (err: Error) => {
      console.error("[receipts] Storage falló:", err.message);
      return null;
    },
  );

  // 6. Misma referencia o mismo pago al minuto
  const dup = await findDuplicate(businessId, receipt);
  if (dup) {
    await registerDuplicate(reporter, dup.original, dup.match, receipt, receiptPath);
    return { kind: "duplicate", original: dup.original, certain: dup.match === "SAME_REFERENCE" };
  }

  // 7. ¿Fue a otra cuenta?
  const destination = await checkDestination(businessId, receipt);
  if (destination) {
    const attempt = await prisma.suspiciousAttempt.create({
      data: {
        businessId,
        kind: "WRONG_DESTINATION",
        status: "OPEN",
        channel: channelOf(reporter),
        ...attemptReceiptFields(receipt),
        attemptedAt: new Date(),
        reportedByPhone: reporter.phone,
        reportedByName: reporter.name,
        receiptPath,
        reason: reasons.wrongDestination,
      },
    });
    return { kind: "wrong_destination", attemptId: attempt.id, destination, receipt };
  }

  // 9. Registrar y cruzar, en fila con todo lo demás del negocio
  const receiptFields: EngineReceiptData = {
    receiptSha256: sha,
    receiptPath,
    reportedByPhone: reporter.phone,
    reportedByName: reporter.name,
    waMessageId: reporter.waMessageId,
    payerName: receipt.payerName,
    reference: receipt.reference,
    destinationLast4: receipt.destinationLast4,
    minutePrecise: receipt.minutePrecise,
  };

  const outcome = await withBusinessLock(businessId, async () => {
    // Otra foto idéntica pudo entrar mientras la IA leía esta.
    const again = await findByExactFile(businessId, sha);
    if (again) return { exact: again };

    const bankPayment = await findBankPaymentForReceipt(businessId, {
      amount: receipt.amount,
      occurredAt: receipt.occurredAt,
      reference: receipt.reference,
      destinationLast4: receipt.destinationLast4,
    });
    if (bankPayment) {
      await verifyWithBankPayment(bankPayment.id, receiptFields);
      return { paymentId: bankPayment.id };
    }

    const created = await prisma.payment.create({
      data: {
        businessId,
        status: "PENDING",
        origin: reporter.via === "WHATSAPP" ? "WHATSAPP" : "MANUAL",
        amount: receipt.amount,
        occurredAt: receipt.occurredAt,
        bankLabel: receipt.bankLabel,
        ...receiptFields,
      },
    });

    const matched = await matchPayment(created.id);
    // pendingNotifiedAt va ANTES de enviar el ⏳ (y dentro de la fila). El panel no espera aviso del bot.
    if (matched.status !== "VERIFIED" && reporter.via === "WHATSAPP") {
      await prisma.payment.update({ where: { id: created.id }, data: { pendingNotifiedAt: new Date() } });
    }
    return { paymentId: created.id };
  });

  if (outcome.exact) return handleExactFile(reporter, outcome.exact, bytes, kind, sha);

  // Releer: entre tanto el banco pudo confirmar.
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: outcome.paymentId } });
  return { kind: payment.status === "VERIFIED" ? "verified" : "pending", payment };
}

function attemptReceiptFields(r: ReceiptData) {
  return {
    amount: r.amount,
    payerName: r.payerName,
    reference: r.reference,
    bankLabel: r.bankLabel,
    occurredAt: r.occurredAt,
  };
}

/** Un intento por número y original cada 2 minutos: la misma foto dos veces no infla Sospechosos. */
async function registerDuplicate(
  reporter: Reporter,
  original: Payment,
  match: "EXACT_FILE" | "SAME_REFERENCE" | "SAME_PAYMENT",
  receipt: ReceiptData | null,
  receiptPath: string | null,
): Promise<void> {
  const recent = await prisma.suspiciousAttempt.findFirst({
    where: {
      businessId: reporter.businessId,
      kind: "DUPLICATE",
      originalPaymentId: original.id,
      reportedByPhone: reporter.phone,
      attemptedAt: { gte: new Date(Date.now() - TWO_MIN_MS) },
    },
  });
  if (recent) return;

  await prisma.suspiciousAttempt.create({
    data: {
      businessId: reporter.businessId,
      kind: "DUPLICATE",
      status: "OPEN",
      channel: channelOf(reporter),
      duplicateMatch: match,
      ...(receipt
        ? attemptReceiptFields(receipt)
        : {
            amount: original.amount,
            payerName: original.payerName,
            reference: original.reference,
            bankLabel: original.bankLabel,
            occurredAt: original.occurredAt,
          }),
      attemptedAt: new Date(),
      reportedByPhone: reporter.phone,
      reportedByName: reporter.name,
      originalPaymentId: original.id,
      receiptPath: receiptPath ?? original.receiptPath,
      reason: match === "SAME_PAYMENT" ? reasons.duplicatePossible : reasons.duplicateCertain,
    },
  });
}

/**
 * Mismo sha256. Si el original quedó sin imagen (Storage falló), esta la completa.
 * Si no, es un duplicado seguro.
 */
async function handleExactFile(
  reporter: Reporter,
  original: Payment,
  bytes: Buffer,
  kind: Exclude<ImageKind, "gif" | "unknown">,
  sha: string,
): Promise<Verdict> {
  if (!original.receiptPath) {
    try {
      const storable = await storableImage(bytes, kind);
      const path = receiptObjectPath(reporter.businessId, sha, storable.ext, original.createdAt);
      await uploadReceipt(path, storable.bytes, storable.mimeType);
      const payment = await prisma.payment.update({ where: { id: original.id }, data: { receiptPath: path } });
      return { kind: "attached", payment };
    } catch (err) {
      // Sin dónde guardarla, sigue siendo el mismo comprobante otra vez.
      console.error("[receipts] no se pudo completar la foto:", (err as Error).message);
    }
  }
  await registerDuplicate(reporter, original, "EXACT_FILE", null, original.receiptPath);
  return { kind: "duplicate", original, certain: true };
}
