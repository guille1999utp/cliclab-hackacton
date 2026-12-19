import { raw, Router } from "express";
import { HttpError } from "../lib/http-error.js";
import { sessionBusiness, sessionUser } from "../middleware/session.js";
import { reviewReceipt, type Verdict } from "../receipts/review.js";
import { toPayment } from "./serialize.js";

/**
 * POST /receipts: un comprobante subido desde el panel. El cuerpo es la imagen tal
 * cual, y se revisa con el mismo camino que una foto mandada al bot.
 */
export const uploadRouter = Router();

const image = raw({ type: () => true, limit: "10mb" });

uploadRouter.post(
  "/receipts",
  (req, res, next) => image(req, res, (err?: { type?: string }) => next(err?.type === "entity.too.large" ? new HttpError(413, "IMAGE_TOO_LARGE", "La imagen pesa más de 10 MB.") : err)),
  async (req, res) => {
    const business = sessionBusiness(req);
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, "IMAGE_MISSING", "No llegó ninguna imagen.");
    const verdict = await reviewReceipt(
      { businessId: business.id, via: "PANEL", name: sessionUser(req).name || null, phone: null, waMessageId: null },
      { bytes: req.body, caption: null, receivedAt: new Date() },
    );
    res.json(toVerdict(verdict));
  },
);

/** Los títulos del bot empiezan con un emoji; el panel pone su propio ícono. */
const withoutEmoji = (text: string) => text.replace(/^[^\p{L}\p{N}¿¡]+/u, "");

function toVerdict(v: Verdict) {
  const base = { payment: null, amount: null, title: null, text: null, tip: null, certain: true, destination: null };
  switch (v.kind) {
    case "rejected":
      return v.message.kind === "card"
        ? { ...base, outcome: "REJECTED", title: withoutEmoji(v.message.header), text: v.message.body, tip: v.message.footer ?? null }
        : { ...base, outcome: "REJECTED", text: v.message.text };
    case "wrong_destination":
      return { ...base, outcome: "WRONG_DESTINATION", amount: v.receipt.amount, destination: v.destination };
    case "duplicate":
      return { ...base, outcome: "DUPLICATE", payment: toPayment(v.original), amount: v.original.amount.toNumber(), certain: v.certain };
    default:
      return { ...base, outcome: v.kind.toUpperCase(), payment: toPayment(v.payment), amount: v.payment.amount.toNumber() };
  }
}
