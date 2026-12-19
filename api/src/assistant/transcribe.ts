import { generateText } from "ai";
import { aiModel } from "../ai/client.js";
import { knownBanks } from "../banks/catalog.js";

const SYSTEM = `Transcribes notas de voz cortas que el dueño de un negocio en Colombia le dicta a un asistente de ventas.
- Devuelve solo lo que dijo, en español, con tildes y signos de puntuación. Nada antes ni después.
- No contestes lo que pregunta, no resumas y no completes ideas.
- Los montos van en cifras: «cuarenta mil» es $40.000, «dos millones» es $2.000.000.
- Quita muletillas y repeticiones («eh», «este»).
- Bancos y billeteras que suele nombrar: ${knownBanks.filter((b) => b.activo).map((b) => b.nombre).join(", ")}.
- Si no se oye a nadie hablar, devuelve exactamente: (silencio)`;

/** Audio corto a texto. Cadena vacía si nadie habló. */
export async function transcribe(audio: Uint8Array, mediaType: string): Promise<string> {
  const { text } = await generateText({
    model: aiModel(),
    system: SYSTEM,
    messages: [{ role: "user", content: [{ type: "file", data: audio, mediaType }, { type: "text", text: "Transcribe esta nota de voz." }] }],
    maxOutputTokens: 1000,
    temperature: 0,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(25_000),
    providerOptions: { google: { thinkingConfig: { thinkingLevel: "minimal" } } },
  });
  const clean = text.trim();
  return /^\(?silencio\)?\.?$/i.test(clean) ? "" : clean.slice(0, 4000);
}
