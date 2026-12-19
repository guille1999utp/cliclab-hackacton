import type { Business, Device } from "@prisma/client";
import { createHash } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../lib/http-error.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      device?: Device & { business: Business };
    }
  }
}

const unlinked = () => new HttpError(401, "DEVICE_REVOKED", "Este celular ya no está vinculado.");

/** En la base solo vive el hash: el token en claro lo tiene únicamente el celular. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Exige el token del celular (`Authorization: Bearer dv_…`). Deja `req.device` con su negocio. */
export const requireDevice: RequestHandler = async (req, _res, next) => {
  const token = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) throw unlinked();
  const device = await prisma.device.findUnique({ where: { tokenHash: hashToken(token) }, include: { business: true } });
  if (!device || device.revokedAt) throw unlinked();
  req.device = device;
  next();
};

export function linkedDevice(req: Request) {
  if (!req.device) throw unlinked();
  return req.device;
}
