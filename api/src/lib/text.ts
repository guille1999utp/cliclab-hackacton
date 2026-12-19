/** Minúsculas, sin tildes y con los espacios colapsados: para comparar, no para mostrar. */
export const normalizeText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** ¿En qué posición aparece `word` como palabra entera? -1 si no está. Los dos van normalizados. */
export function wordIndex(text: string, word: string): number {
  const escaped = normalizeText(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.search(new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`));
}

/** Qué falló, sin el mensaje ni el cuerpo: pueden traer el aviso del banco o un token. */
export function errorTag(err: unknown): string {
  const e = err as { name?: string; code?: unknown; status?: unknown; statusCode?: unknown } | null;
  return [e?.name ?? "Error", e?.code ?? e?.status ?? e?.statusCode].filter(Boolean).join(" ");
}
