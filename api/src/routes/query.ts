import type { Request } from "express";
import { z } from "zod";

/** `?page=&pageSize=` con valores de respaldo: un número raro no es un error. */
export const pageQuery = (defaultSize: number) => ({
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(50).catch(defaultSize),
});

export const slice = ({ page, pageSize }: { page: number; pageSize: number }) => ({ skip: (page - 1) * pageSize, take: pageSize });

/** Un filtro vacío (`?q=`) es no filtrar. */
export const filters = (req: Request) => Object.fromEntries(Object.entries(req.query).filter(([, value]) => value !== ""));

/** Un día de Bogotá, `YYYY-MM-DD`. */
export const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha va como AAAA-MM-DD.")
  .refine((v) => new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v), "Esa fecha no existe.");

/** Suma de pesos con centavos, sin la basura de los decimales binarios. */
export const addMoney = (values: number[]) => Math.round(values.reduce((total, v) => total + v, 0) * 100) / 100;
