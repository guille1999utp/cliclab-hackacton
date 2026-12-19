import type { Bank } from "@prisma/client";
import { prisma } from "../db.js";

/** El catálogo está en la base de datos y se lee una vez, al arrancar. */
export async function loadBanks(): Promise<Bank[]> {
  const banks = await prisma.bank.findMany({ orderBy: { orden: "asc" } });
  if (!banks.length) throw new Error("No hay bancos en la base de datos. Cárgalos con: npx tsx scripts/cargar-bancos.ts archivo.json");
  return banks;
}
