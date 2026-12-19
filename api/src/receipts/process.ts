import type { ReceiptData as EngineReceiptData } from "../matching/index.js";
import {
  findBankPaymentForReceipt,
  matchPayment,
  prisma,
  verifyWithBankPayment,
  withBusinessLock,
} from "../whatsapp/contracts.js";
import type { ActiveMember } from "../whatsapp/identify.js";
import { downloadMedia } from "../whatsapp/kapso.js";
import { claimNotification, trackPendingSend } from "../whatsapp/ledger.js";
import {
  duplicate,
  formatErrors,
  pending,
  readingErrors,
  receiptAttached,
  unexpectedError,
  verified,
  wrongDestination,
  type OutMessage,
} from "../whatsapp/messages.js";
import type { IncomingMessage } from "../whatsapp/normalize.js";
import { checkDestination } from "./destination.js";
import { findByExactFile, findDuplicate } from "./duplicates.js";
import { readReceipt } from "./extract.js";
import { imageForAi, sha256, sniffImage, storableImage, UnsupportedImageError } from "./image.js";
import { reasons } from "./reasons.js";
import { receiptObjectPath, uploadReceipt } from "./storage.js";
import { deriveReceipt, validateReading, type ReceiptData, type Rejection } from "./validate.js";
import { originalView, paymentView } from "./view.js";

// GUIA-WHATSAPP §5: procesar un comprobante, de la descarga al veredicto.

export interface ReceiptContext {
  member: ActiveMember;
  msg: IncomingMessage;
  send: (m: OutMessage) => Promise<void>;
}

type Payment = NonNullable<Awaited<ReturnType<typeof findByExactFile>>>;

const TWO_MIN_MS = 2 * 60 * 1000;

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

export async function processReceipt({ member, msg, send }: ReceiptContext): Promise<void> {
  const business = member.business;

  // 1. Descargar de una (tope 8 s y 10 MB)
  if (!msg.mediaUrl) {
    await send(unexpectedError());
    return;
  }
  const { bytes } = await downloadMedia(msg.mediaUrl, { timeoutMs: 8_000, maxBytes: 10 * 1024 * 1024 });

  const kind = sniffImage(bytes);
  if (kind === "gif") return send(formatErrors.gif());
  if (kind === "unknown") return send(formatErrors.unknown());

  // 2–3. Mismo archivo → duplicado seguro, sin llamar a la IA
  const sha = sha256(bytes);
  const exact = await findByExactFile(business.id, sha);
  if (exact) return handleExactFile({ member, msg, send }, exact, bytes, kind, sha);

  // 4–5. Leer con IA y validar
  let storable: Awaited<ReturnType<typeof storableImage>>;
  try {
    storable = await storableImage(bytes, kind);
  } catch (err) {
    if (err instanceof UnsupportedImageError) return send(formatErrors.unknown());
    throw err;
  }
  const reading = await readReceipt(await imageForAi(storable.bytes));
  const rejection = validateReading(reading);
  if (rejection) return send(rejectionMessage(rejection));
  const receipt = deriveReceipt(reading, { caption: msg.caption, receivedAt: msg.receivedAt });

  // 8 (adelantado): guardar la imagen. Si falla, el pago se registra igual.
  const objectPath = receiptObjectPath(business.id, sha, storable.ext);
  const receiptPath = await uploadReceipt(objectPath, storable.bytes, storable.mimeType).then(
    () => objectPath,
    (err: Error) => {
      console.error("[receipts] Storage falló:", err.message);
      return null;
    },
  );

  // 6. Misma referencia o mismo pago al minuto
  const dup = await findDuplicate(business.id, receipt);
  if (dup) {
    await registerDuplicate(member, dup.original, dup.match, receipt, receiptPath);
    return send(duplicate(originalView(dup.original), dup.match === "SAME_REFERENCE"));
  }

  // 7. ¿Fue a otra cuenta?
  const destination = await checkDestination(business.id, receipt);
  if (destination) {
    const attempt = await prisma.suspiciousAttempt.create({
      data: {
        businessId: business.id,
        kind: "WRONG_DESTINATION",
        status: "OPEN",
        channel: "WHATSAPP",
        ...attemptReceiptFields(receipt),
        attemptedAt: new Date(),
        reportedByPhone: member.phone,
        reportedByName: member.name,
        receiptPath,
        reason: reasons.wrongDestination,
      },
    });
    return send(wrongDestination(attempt.id, destination, business.name, paymentView(receipt)));
  }

  // 9. Registrar y cruzar, en fila con todo lo demás del negocio
  const receiptFields: EngineReceiptData = {
    receiptSha256: sha,
    receiptPath,
    reportedByPhone: member.phone,
    reportedByName: member.name,
    waMessageId: msg.waMessageId,
    payerName: receipt.payerName,
    reference: receipt.reference,
    destinationLast4: receipt.destinationLast4,
    minutePrecise: receipt.minutePrecise,
  };

  const outcome = await withBusinessLock(business.id, async () => {
    // Otra foto idéntica pudo entrar mientras la IA leía esta.
    const again = await findByExactFile(business.id, sha);
    if (again) return { kind: "exact" as const, payment: again };

    const bankPayment = await findBankPaymentForReceipt(business.id, {
      amount: receipt.amount,
      occurredAt: receipt.occurredAt,
      reference: receipt.reference,
      destinationLast4: receipt.destinationLast4,
    });
    if (bankPayment) {
      await verifyWithBankPayment(bankPayment.id, receiptFields);
      return { kind: "verified" as const, paymentId: bankPayment.id };
    }

    const created = await prisma.payment.create({
      data: {
        businessId: business.id,
        status: "PENDING",
        origin: "WHATSAPP",
        amount: receipt.amount,
        occurredAt: receipt.occurredAt,
        payerName: receipt.payerName,
        reference: receipt.reference,
        bankLabel: receipt.bankLabel,
        destinationLast4: receipt.destinationLast4,
        receiptSha256: sha,
        receiptPath,
        minutePrecise: receipt.minutePrecise,
        reportedByPhone: member.phone,
        reportedByName: member.name,
        waMessageId: msg.waMessageId,
      },
    });

    const matched = await matchPayment(created.id);
    if (matched.status === "VERIFIED") return { kind: "verified" as const, paymentId: created.id };

    // pendingNotifiedAt va ANTES de enviar el ⏳ (y dentro de la fila).
    await prisma.payment.update({ where: { id: created.id }, data: { pendingNotifiedAt: new Date() } });
    return { kind: "pending" as const, paymentId: created.id };
  });

  if (outcome.kind === "exact") return handleExactFile({ member, msg, send }, outcome.payment, bytes, kind, sha);

  // Releer: entre tanto el banco pudo confirmar.
  const fresh = await prisma.payment.findUniqueOrThrow({ where: { id: outcome.paymentId } });
  const imageNotSaved = !fresh.receiptPath;

  if (fresh.status === "VERIFIED") {
    if (claimNotification(`verified:${fresh.id}`)) {
      await send(verified(fresh.id, paymentView(fresh), { imageNotSaved }));
    }
    return;
  }

  const sending = send(pending(fresh.id, paymentView(fresh), { imageNotSaved }));
  trackPendingSend(fresh.id, sending);
  await sending;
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
  member: ActiveMember,
  original: Payment,
  match: "EXACT_FILE" | "SAME_REFERENCE" | "SAME_PAYMENT",
  receipt: ReceiptData | null,
  receiptPath: string | null,
): Promise<void> {
  const recent = await prisma.suspiciousAttempt.findFirst({
    where: {
      businessId: member.businessId,
      kind: "DUPLICATE",
      originalPaymentId: original.id,
      reportedByPhone: member.phone,
      attemptedAt: { gte: new Date(Date.now() - TWO_MIN_MS) },
    },
  });
  if (recent) return;

  await prisma.suspiciousAttempt.create({
    data: {
      businessId: member.businessId,
      kind: "DUPLICATE",
      status: "OPEN",
      channel: "WHATSAPP",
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
      reportedByPhone: member.phone,
      reportedByName: member.name,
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
  { member, send }: Omit<ReceiptContext, "msg"> & { msg: IncomingMessage },
  original: Payment,
  bytes: Buffer,
  kind: ReturnType<typeof sniffImage>,
  sha: string,
): Promise<void> {
  if (!original.receiptPath && kind !== "gif" && kind !== "unknown") {
    const storable = await storableImage(bytes, kind);
    const path = receiptObjectPath(member.businessId, sha, storable.ext, original.createdAt);
    await uploadReceipt(path, storable.bytes, storable.mimeType);
    await prisma.payment.update({ where: { id: original.id }, data: { receiptPath: path } });
    return send(receiptAttached());
  }
  await registerDuplicate(member, original, "EXACT_FILE", null, original.receiptPath);
  return send(duplicate(originalView(original), true));
}
