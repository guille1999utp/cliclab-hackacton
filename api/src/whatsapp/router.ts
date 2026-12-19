import { Router } from "express";
import { requireConfig } from "../config.js";
import { handleIncoming } from "./handler.js";
import { normalizeWebhook } from "./normalize.js";
import { RecentSet } from "./recent-set.js";
import { isValidKapsoSignature } from "./signature.js";

/**
 * POST /webhooks/kapso: webhook de Kapso. Montado en app.ts DESPUÉS de express.json(),
 * que deja el cuerpo sin parsear en `req.rawBody` para verificar la firma.
 */
export const whatsappRouter = Router();

/** Kapso reintenta con el mismo X-Idempotency-Key. */
const deliveries = new RecentSet(1_000);

whatsappRouter.post("/kapso", (req, res) => {
  // 1. Firma: HMAC-SHA256 hex del cuerpo crudo, en X-Webhook-Signature
  const raw = req.rawBody;
  if (!raw || !isValidKapsoSignature(raw, req.header("x-webhook-signature"), requireConfig("KAPSO_WEBHOOK_SECRET"))) {
    res.status(401).json({ error: { code: "INVALID_SIGNATURE", message: "Firma inválida." } });
    return;
  }

  // 2. 200 de una (Kapso exige respuesta en menos de 10 s y reintenta si no)
  const deliveryId = req.header("x-idempotency-key");
  const repeated = deliveryId ? deliveries.seen(deliveryId) : false;
  res.sendStatus(200);
  if (repeated) return;

  // 3–4. Normalizar y quedarse solo con los mensajes entrantes
  const messages = normalizeWebhook(req.body, req.header("x-webhook-event") ?? undefined);

  // En segundo plano, en orden de llegada
  void (async () => {
    for (const m of messages) {
      await handleIncoming(m).catch((err) => console.error("[whatsapp] error no controlado:", err));
    }
  })();
});
