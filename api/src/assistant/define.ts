import type { Business, User } from "@prisma/client";
import type { z } from "zod";

export interface ToolContext {
  business: Business;
  user: Pick<User, "id" | "name" | "email">;
}

export interface AssistantTool<I = unknown> {
  name: string;
  description: string;
  input: z.ZodType<I>;
  /** Cambia algo: primero sale la tarjeta «¿Lo hago?». */
  write?: boolean;
  /** Lo que se va a hacer, línea por línea, calculado con los datos reales. Si lanza `ToolError`, no se pregunta. */
  preview?: (input: I, ctx: ToolContext) => Promise<string[]>;
  run: (input: I, ctx: ToolContext) => Promise<Record<string, unknown>>;
  /** Lo que lee el modelo, si la tarjeta lleva más datos de los que necesita. */
  forModel?: (output: Record<string, unknown>) => Record<string, unknown>;
}

/** Mantiene el tipo de la entrada en cada herramienta y lo suelta al juntarlas. */
export const tool = <I>(def: AssistantTool<I>) => def as unknown as AssistantTool;

/** Error que el modelo puede contarle a la persona. */
export class ToolError extends Error {}
