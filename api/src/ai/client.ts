import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import type { z } from "zod";
import { config, requireConfig } from "../config.js";

interface ExtractInput<T> {
  /** Todos los campos obligatorios y `nullable`: los opcionales hacen fallar la salida estructurada. */
  schema: z.ZodType<T>;
  system: string;
  text?: string;
  imageBytes?: Uint8Array;
  mimeType?: string;
}

/** Modelo por defecto (AI_MODEL). */
export const aiModel = () => createGoogleGenerativeAI({ apiKey: requireConfig("GOOGLE_GENERATIVE_AI_API_KEY") })(config.AI_MODEL);

/** Saca un objeto tipado de un texto o una imagen. 30 s de tope y 1 reintento. */
export async function extractObject<T>({ schema, system, text, imageBytes, mimeType }: ExtractInput<T>): Promise<T> {
  const { output } = await generateText({
    model: aiModel(),
    system,
    output: Output.object({ schema }),
    messages: [
      {
        role: "user",
        content: [
          ...(imageBytes ? [{ type: "file" as const, data: imageBytes, mediaType: mimeType ?? "image/jpeg" }] : []),
          { type: "text" as const, text: text ?? "Lee la imagen." },
        ],
      },
    ],
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(30_000),
  });
  return output as T;
}
