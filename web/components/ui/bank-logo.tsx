"use client";

import Image from "next/image";
import { cn } from "@/lib/cn";
import { useBanks } from "@/lib/queries";
import type { Bank } from "@/lib/types";

/**
 * Los que tienen archivo en `public/bancos/<key>.webp`. Van aquí, y no solo en el
 * API, para que el logo salga junto con la fila. El resto usa su inicial y su color.
 */
const LOGOS = {
  BANCOLOMBIA: "Bancolombia",
  NEQUI: "Nequi",
  DAVIPLATA: "DaviPlata",
  DAVIVIENDA: "Davivienda",
  WOMPI: "Wompi",
  NU: "Nu Colombia",
  LULO_BANK: "Lulo Bank",
  RAPPI: "Rappi",
  BANCO_OCCIDENTE: "Banco de Occidente",
  BANCO_CAJA_SOCIAL: "Banco Caja Social",
  BANCO_FALABELLA: "Banco Falabella",
};

/** «Banco Davivienda», «Davivienda» y «DAVIVIENDA» son el mismo banco. */
const plain = (name: string) =>
  name
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b(banco|bank|de|colombia)\b/g, "")
    .replace(/\s+/g, "");

const BY_NAME = new Map(Object.entries(LOGOS).map(([key, nombre]) => [plain(nombre), { key, nombre, color: "" }]));

const SIZE = { sm: "size-5 rounded-md text-[0.65rem]", md: "size-7 rounded-lg text-sm", lg: "size-10 rounded-xl text-lg" };

/** Logo del banco. Va siempre al lado del nombre, nunca solo. */
export function BankLogo({ bank, size = "md", className }: { bank?: Pick<Bank, "key" | "nombre" | "color">; size?: keyof typeof SIZE; className?: string }) {
  const box = cn("grid shrink-0 place-items-center overflow-hidden bg-ink/15 font-semibold text-white ring-1 ring-ink/10", SIZE[size], className);
  if (bank && bank.key in LOGOS) return <Image src={`/bancos/${bank.key}.webp`} alt="" width={128} height={128} unoptimized className={box} />;
  return (
    <span aria-hidden className={box} style={bank ? { backgroundColor: bank.color } : undefined}>
      {bank?.nombre[0]}
    </span>
  );
}

/** Busca un banco por clave o por el nombre con que venga en el comprobante. */
export function useFindBank() {
  const { data } = useBanks();
  return (nameOrKey: string | null): Pick<Bank, "key" | "nombre" | "color"> | undefined =>
    nameOrKey ? (BY_NAME.get(plain(nameOrKey)) ?? data?.find((b) => b.key === nameOrKey || b.nombre === nameOrKey)) : undefined;
}
