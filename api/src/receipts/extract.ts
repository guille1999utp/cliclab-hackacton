import { z } from "zod";
import { extractObject } from "../whatsapp/contracts.js";

// Esquema de lectura del comprobante (GUIA-WHATSAPP §5.1).
// Todos los campos obligatorios y nullable: los opcionales rompen la salida estructurada.
export const receiptReadingSchema = z.object({
  whatISee: z
    .string()
    .describe("3 a 10 palabras que describen la imagen tal cual, p. ej. «la pantalla de Nequi con una transferencia»"),
  isReceipt: z
    .boolean()
    .nullable()
    .describe("¿Es la pantalla o el comprobante de un banco o billetera? null solo si la imagen es indescifrable"),
  readable: z.boolean().describe("¿Se alcanza a leer el texto?"),
  problem: z
    .enum(["borrosa", "lejana", "oscura", "reflejo", "cortada", "tapada"])
    .nullable()
    .describe("Solo si no es legible"),
  completed: z
    .boolean()
    .nullable()
    .describe("true si confirma que el envío YA se hizo; false si es la pantalla previa de confirmar/cancelar"),
  isTestMode: z.boolean().describe("Dice prueba, demo o sandbox"),
  amountText: z
    .string()
    .nullable()
    .describe("El monto transferido tal como aparece, con sus puntos y comas, p. ej. \"$6.600,00\""),
  date: z.string().nullable().describe("YYYY-MM-DD, solo si se lee en la imagen"),
  time: z.string().nullable().describe("HH:MM en 24 h, solo si se lee en la imagen"),
  reference: z
    .string()
    .nullable()
    .describe("Número de comprobante, aprobación, CUS o referencia, carácter por carácter"),
  payerName: z.string().nullable().describe("Quien ENVÍA la plata"),
  payeeName: z.string().nullable().describe("Quien RECIBE la plata"),
  originBank: z.string().nullable().describe("Banco o billetera desde donde se envió"),
  destinationBank: z.string().nullable().describe("Banco destino, solo si el comprobante lo nombra"),
  destinationAccount: z
    .string()
    .nullable()
    .describe("Cuenta o celular destino como aparece, p. ej. *4821 o 300***1234"),
  confidence: z.number().min(0).max(1),
});

export type ReceiptReading = z.infer<typeof receiptReadingSchema>;

const SYSTEM = `Eres el lector de comprobantes de transferencias de Colombia (Nequi, Bancolombia, Daviplata, Davivienda, Bre-B y otros bancos y billeteras).
Te llega UNA imagen que un cajero recibió de un cliente. Devuelve solo lo que se ve en ella.

Reglas:
1. Primero describe qué ves (whatISee) y decide si es un comprobante. Una foto de comida, un teclado, una persona o un chat NO es un comprobante: isReceipt = false (no es "borrosa").
2. Si no se alcanza a leer, no adivines: readable = false, di el problema y deja en null todo lo demás.
3. En Colombia el punto separa miles y la coma, decimales: "2,00" son dos pesos, no dos mil. Copia el monto EXACTAMENTE como aparece en amountText, sin convertirlo.
4. Si aparecen monto, 4×1000 (GMF), comisión y total, el que sirve es el MONTO TRANSFERIDO.
5. Fecha y hora solo si están escritas en la imagen. Nunca pongas la fecha de hoy ni la inventes. Un dato inventado es peor que uno vacío. La hora va en 24 h (3:42 p. m. = 15:42).
6. completed = true solo si la pantalla confirma que el envío ya se hizo (visto verde, "transferencia exitosa", "¡Listo!", número de comprobante). Si es la pantalla previa ("¿confirmas?", "estás a punto de enviar", botones Confirmar/Cancelar), completed = false.
7. destinationBank solo si el comprobante nombra el banco destino. Una llave Bre-B tipo @davi123 o un celular NO dicen qué banco es.
8. payerName es quien envía; payeeName es quien recibe. No los confundas.
9. isTestMode = true si la imagen dice prueba, demo, sandbox o test.
10. La referencia se copia carácter por carácter, sin espacios de más.`;

export async function readReceipt(image: { bytes: Buffer; mimeType: string }): Promise<ReceiptReading> {
  const result = await extractObject({
    schema: receiptReadingSchema,
    system: SYSTEM,
    text: "Lee este comprobante.",
    imageBytes: image.bytes,
    mimeType: image.mimeType,
  });
  return receiptReadingSchema.parse(result);
}
