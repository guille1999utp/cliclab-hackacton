import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

/** Error con código y mensaje en español listo para mostrar. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (message = "No encontramos lo que buscas.") => new HttpError(404, "NOT_FOUND", message);

/** Formato único de error: { error: { code, message } }. */
export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof ZodError) {
    const message = err.issues[0]?.message ?? "Revisa los datos.";
    res.status(400).json({ error: { code: "INVALID_INPUT", message } });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "El cuerpo no es un JSON válido." } });
    return;
  }
  // Nunca el cuerpo ni las cabeceras: pueden traer avisos del banco o tokens.
  console.error(`[api] ${req.method} ${req.path}`, err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Algo falló de nuestro lado. Intenta otra vez." } });
};
