import type { Business, User } from "@prisma/client";
import { fromNodeHeaders } from "better-auth/node";
import type { Request, RequestHandler } from "express";
import { auth } from "../auth.js";
import { prisma } from "../db.js";
import { HttpError } from "../lib/http-error.js";
import { linkedDevice, requireDevice } from "./device.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: Pick<User, "id" | "name" | "email" | "image">;
      /** `null` antes del onboarding. */
      business?: Business | null;
      /** Cuerpo sin parsear, para verificar firmas de webhooks. */
      rawBody?: Buffer;
    }
  }
}

/** Exige sesión. Deja `req.user` y `req.business`. */
export const requireSession: RequestHandler = async (req, _res, next) => {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) throw new HttpError(401, "UNAUTHORIZED", "Tu sesión se cerró. Entra de nuevo.");
  const { id, name, email, image } = session.user;
  req.user = { id, name, email, image: image ?? null };
  req.business = await prisma.business.findUnique({ where: { ownerId: id } });
  next();
};

export function sessionUser(req: Request) {
  if (!req.user) throw new HttpError(401, "UNAUTHORIZED", "Tu sesión se cerró. Entra de nuevo.");
  return req.user;
}

/** El negocio sale siempre de la sesión, nunca de la URL. */
export function sessionBusiness(req: Request): Business {
  if (!req.business) throw new HttpError(409, "NO_BUSINESS", "Primero cuéntanos de tu negocio.");
  return req.business;
}

/**
 * Sesión del panel o token del celular (`Bearer dv_…`). Con el token, el negocio
 * sale del celular vinculado y el usuario es el dueño, con el nombre del celular.
 */
export const requireSessionOrDevice: RequestHandler = async (req, res, next) => {
  if (!/^Bearer\s+dv_/i.test(req.headers.authorization ?? "")) return requireSession(req, res, next);
  await requireDevice(req, res, () => undefined);
  const device = linkedDevice(req);
  const owner = await prisma.user.findUnique({ where: { id: device.business.ownerId }, select: { id: true, email: true, image: true } });
  if (!owner) throw new HttpError(401, "DEVICE_REVOKED", "Este celular ya no está vinculado.");
  req.user = { ...owner, name: device.name };
  req.business = device.business;
  next();
};
