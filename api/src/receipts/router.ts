import { Router, type Request, type Response } from "express";
import { prisma } from "../db.js";
import { HttpError, notFound } from "../lib/http-error.js";
import { sessionBusiness } from "../middleware/session.js";
import { downloadReceipt } from "./storage.js";

/**
 * Corre con sesión (app.ts: /api/v1 + requireSession). El negocio sale de la sesión, nunca de la URL.
 *   GET /api/v1/payments/:id/receipt   → la imagen del pago (contrato, PLAN.md §7)
 *   GET /api/v1/suspicious/:id/receipt → la imagen de un intento sospechoso (miniatura del panel)
 */
export const receiptsRouter = Router();

async function serve(req: Request, res: Response, which: "payment" | "suspicious") {
  const business = sessionBusiness(req);
  const id = String(req.params.id);

  const row =
    which === "payment"
      ? await prisma.payment.findFirst({ where: { id, businessId: business.id }, select: { receiptPath: true } })
      : await prisma.suspiciousAttempt.findFirst({ where: { id, businessId: business.id }, select: { receiptPath: true } });

  if (!row) throw notFound(which === "payment" ? "No encontramos ese pago." : "No encontramos ese intento.");
  if (!row.receiptPath) throw new HttpError(404, "RECEIPT_NOT_FOUND", "Este registro no tiene comprobante.");

  let image: Awaited<ReturnType<typeof downloadReceipt>>;
  try {
    image = await downloadReceipt(row.receiptPath);
  } catch (err) {
    console.error("[receipts] no se pudo servir la imagen:", (err as Error).message);
    throw new HttpError(502, "RECEIPT_UNAVAILABLE", "No pudimos cargar la imagen del comprobante.");
  }
  res.setHeader("Content-Type", image.contentType);
  res.setHeader("Cache-Control", "private, max-age=300");
  res.send(image.bytes);
}

receiptsRouter.get("/payments/:id/receipt", (req, res) => serve(req, res, "payment"));
receiptsRouter.get("/suspicious/:id/receipt", (req, res) => serve(req, res, "suspicious"));
