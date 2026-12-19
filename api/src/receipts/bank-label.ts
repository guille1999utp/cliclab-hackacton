import { normalizeText } from "../whatsapp/intents.js";

// Convierte lo que la IA leyó como banco ("Bancolombia S.A.", "NEQUI", "Banco Davivienda")
// al `nombre` exacto de bancos.json, para que el panel lo pinte con su color.
// Los nombres tienen que ser idénticos a los de bancos.json.

interface BankAlias {
  key: string;
  nombre: string;
  /** Entidad para «Otra cuenta»: Daviplata y Davivienda son la misma; Nequi y Bancolombia no. */
  entity: string;
  match: RegExp;
}

const BANKS: BankAlias[] = [
  { key: "DAVIPLATA", nombre: "DaviPlata", entity: "DAVIVIENDA", match: /\bdavi ?plata\b/ },
  { key: "DAVIVIENDA", nombre: "Davivienda", entity: "DAVIVIENDA", match: /\bdavivienda\b/ },
  { key: "NEQUI", nombre: "Nequi", entity: "NEQUI", match: /\bnequi\b/ },
  { key: "BANCOLOMBIA", nombre: "Bancolombia", entity: "BANCOLOMBIA", match: /\bbancolombia\b/ },
  { key: "BANCO_CAJA_SOCIAL", nombre: "Banco Caja Social", entity: "BANCO_CAJA_SOCIAL", match: /\bcaja social\b/ },
  { key: "BBVA", nombre: "BBVA Colombia", entity: "BBVA", match: /\bbbva\b/ },
  { key: "LULO_BANK", nombre: "Lulo Bank", entity: "LULO_BANK", match: /\blulo\b/ },
  { key: "NU", nombre: "Nu Colombia", entity: "NU", match: /\b(nu|nubank|nu colombia)\b/ },
  { key: "BANCO_BOGOTA", nombre: "Banco de Bogotá", entity: "BANCO_BOGOTA", match: /\b(banco de )?bogota\b/ },
  { key: "BANCO_OCCIDENTE", nombre: "Banco de Occidente", entity: "BANCO_OCCIDENTE", match: /\boccidente\b/ },
  { key: "BANCO_POPULAR", nombre: "Banco Popular", entity: "BANCO_POPULAR", match: /\bbanco popular\b/ },
  { key: "AV_VILLAS", nombre: "Banco AV Villas", entity: "AV_VILLAS", match: /\bav ?villas\b/ },
  { key: "BANCO_AGRARIO", nombre: "Banco Agrario", entity: "BANCO_AGRARIO", match: /\bagrario\b/ },
  { key: "SCOTIABANK_COLPATRIA", nombre: "Scotiabank Colpatria", entity: "SCOTIABANK_COLPATRIA", match: /\b(colpatria|scotiabank)\b/ },
  { key: "ITAU", nombre: "Itaú Colombia", entity: "ITAU", match: /\bitau\b/ },
  { key: "BANCO_FALABELLA", nombre: "Banco Falabella", entity: "BANCO_FALABELLA", match: /\bfalabella\b/ },
  { key: "RAPPI", nombre: "RappiPay", entity: "RAPPI", match: /\brappi ?(pay|cuenta)?\b/ },
  { key: "MOVII", nombre: "Movii", entity: "MOVII", match: /\bmovii\b/ },
  { key: "WOMPI", nombre: "Wompi", entity: "WOMPI", match: /\bwompi\b/ },
  { key: "BOLD", nombre: "Bold", entity: "BOLD", match: /\bbold\b/ },
];

export interface KnownBank {
  key: string;
  nombre: string;
  entity: string;
}

export function resolveBank(text: string | null | undefined): KnownBank | null {
  if (!text) return null;
  const t = normalizeText(text);
  const hit = BANKS.find((b) => b.match.test(t));
  return hit ? { key: hit.key, nombre: hit.nombre, entity: hit.entity } : null;
}

export function entityForKey(bankKey: string): string {
  return BANKS.find((b) => b.key === bankKey)?.entity ?? bankKey;
}

/** Lo que se guarda en Payment.bankLabel: el nombre del catálogo, o el texto tal cual si no se reconoce. */
export function bankLabelFor(text: string | null | undefined): string | null {
  const bank = resolveBank(text);
  if (bank) return bank.nombre;
  const clean = text?.trim();
  return clean ? clean.slice(0, 60) : null;
}
