/**
 * Pasa el catálogo de bancos de un archivo privado a la base de datos.
 * Uso, dentro de api/:  npx tsx scripts/cargar-bancos.ts ../privado/bancos.json
 * El archivo no va en el repositorio. El API lee los cambios al reiniciar.
 */
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { prisma } from "../src/db.js";

const list = z.array(z.string().trim().min(1));
const bank = z.object({
  key: z.string().regex(/^[A-Z_]+$/),
  nombre: z.string().min(1),
  activo: z.boolean(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  prioridad: z.number().int(),
  emailSenders: list,
  smsSenders: list,
  smsKeywords: list,
  appsAndroid: list,
  pideUltimos4: z.boolean(),
});

const file = process.argv[2];
if (!file) throw new Error("Falta el archivo: npx tsx scripts/cargar-bancos.ts archivo.json");
const { bancos } = z.object({ bancos: z.array(bank).min(1) }).parse(JSON.parse(await readFile(file, "utf8")));
await prisma.$transaction(bancos.map(({ key, ...data }, orden) => prisma.bank.upsert({ where: { key }, create: { key, ...data, orden }, update: { ...data, orden } })));
console.log(`Listo: ${bancos.length} bancos, ${bancos.filter((b) => b.activo).length} encendidos.`);
await prisma.$disconnect();
