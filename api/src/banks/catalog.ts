import raw from "./bancos.json" with { type: "json" };

export interface Bank {
  key: string;
  nombre: string;
  activo: boolean;
  color: string;
  prioridad: number;
  emailSenders: string[];
  smsSenders: string[];
  smsKeywords: string[];
  appsAndroid: string[];
  pideUltimos4: boolean;
}

/** Todo el catálogo, también los apagados: sirve para no confundir un aviso de otro banco. */
export const knownBanks: Bank[] = raw.bancos;
/** Los encendidos: los que se ofrecen y se leen. */
export const banks = knownBanks.filter((b) => b.activo);

export const bankByKey = (key: string | null | undefined) => knownBanks.find((b) => b.key === key) ?? null;

/**
 * Banco de un remitente de correo. Una entrada con "@" exige la dirección igual;
 * sin "@" es un dominio y acepta subdominios. Nunca por "contiene": es la defensa
 * contra un correo falso que dice ser del banco.
 */
export function bankForSender(from: string): string | null {
  const address = (from.match(/<([^<>]+)>\s*$/)?.[1] ?? from).trim().toLowerCase();
  const domain = address.split("@")[1];
  if (!domain) return null;
  const match = banks.find((b) =>
    b.emailSenders.some((entry) => (entry.includes("@") ? address === entry : domain === entry || domain.endsWith(`.${entry}`))),
  );
  return match?.key ?? null;
}

const union = (pick: (b: Bank) => string[]) => [...new Set(banks.flatMap(pick))];

/** Listas con las que el celular Android filtra antes de mandar nada. */
export const captureLists = () => ({
  smsSenders: union((b) => b.smsSenders),
  smsKeywords: union((b) => b.smsKeywords),
  packages: union((b) => b.appsAndroid),
  bankNames: banks.map((b) => b.nombre),
});
