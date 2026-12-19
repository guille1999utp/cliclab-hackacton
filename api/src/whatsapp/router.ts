import { Router } from "express";

/** Webhook de Kapso (Guillermo). `req.rawBody` trae el cuerpo sin parsear para verificar la firma. */
export const whatsappRouter = Router();

whatsappRouter.post("/kapso", (_req, res) => {
  res.status(501).json({ error: { code: "NOT_IMPLEMENTED", message: "El bot todavía no está conectado." } });
});
