import type { Incoming } from "../types";

const UNITS = "cero un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiún veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split(" ");
const TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const HUNDREDS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

function below1000(n: number): string {
  if (n === 100) return "cien";
  if (n > 100) return [HUNDREDS[Math.floor(n / 100)], n % 100 ? below1000(n % 100) : ""].filter(Boolean).join(" ");
  if (n < 30) return UNITS[n]!;
  return TENS[Math.floor(n / 10)]! + (n % 10 ? ` y ${UNITS[n % 10]}` : "");
}

function below1Million(n: number): string {
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  return [thousands ? (thousands === 1 ? "mil" : `${below1000(thousands)} mil`) : "", rest || !thousands ? below1000(rest) : ""].filter(Boolean).join(" ");
}

/**
 * 38500 → «treinta y ocho mil quinientos pesos». En palabras porque una voz de
 * México o Estados Unidos lee «38.500» como treinta y ocho punto cinco.
 */
export function spokenCop(value: number): string {
  const pesos = Math.floor(value);
  const cents = Math.round((value - pesos) * 100);
  const millions = Math.floor(pesos / 1_000_000);
  const rest = pesos % 1_000_000;
  const words = [millions ? (millions === 1 ? "un millón" : `${below1Million(millions)} millones`) : "", rest || !millions ? below1Million(rest) : ""].filter(Boolean).join(" ");
  return `${words}${millions && !rest ? " de" : ""} ${pesos === 1 ? "peso" : "pesos"}${cents ? ` con ${below1000(cents)} ${cents === 1 ? "centavo" : "centavos"}` : ""}`;
}

/** «YURANI CAS***» → «Yurani»: en mayúsculas hay voces que deletrean, y los asteriscos se leen. */
const spokenName = (name: string | null) =>
  (name ?? "")
    .split(/\s+/)
    .filter((word) => /^[\p{L}.'-]+$/u.test(word))
    .map((word) => word[0]!.toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

/** «Entraron treinta y ocho mil quinientos pesos de Yurani Castaño, por Nequi.» */
export function incomePhrase({ amount, payerName, bankLabel }: Omit<Incoming, "id">, { payer, bank }: { payer: boolean; bank: boolean }): string {
  const name = payer ? spokenName(payerName) : "";
  return `${amount < 2 ? "Entró" : "Entraron"} ${spokenCop(amount)}${name ? ` de ${name}` : ""}${bank && bankLabel ? `, por ${bankLabel}` : ""}.`;
}

/** Cuando entran muchos a la vez, uno solo. */
export const summaryPhrase = (items: Incoming[]) => `Entraron ${below1000(items.length)} pagos, por ${spokenCop(items.reduce((sum, i) => sum + i.amount, 0))} en total.`;
