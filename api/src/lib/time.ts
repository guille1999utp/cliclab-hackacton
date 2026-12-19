/** Bogotá es UTC-5 fijo, sin horario de verano. Todo lo de zona horaria vive aquí. */
const OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** La fecha corrida para que los getters UTC devuelvan la hora de Bogotá. */
const shifted = (date: Date) => new Date(date.getTime() - OFFSET_MS);

/** "2026-12-19": el día calendario en Bogotá. */
export function bogotaDay(date: Date = new Date()): string {
  return shifted(date).toISOString().slice(0, 10);
}

/** 0 a 23, hora de Bogotá. */
export function bogotaHour(date: Date): number {
  return shifted(date).getUTCHours();
}

/** Rango [from, to) en UTC del día de Bogotá. Acepta un instante o "YYYY-MM-DD". */
export function bogotaDayRange(date: Date | string): { from: Date; to: Date } {
  const day = typeof date === "string" ? date : bogotaDay(date);
  const from = new Date(`${day}T00:00:00-05:00`);
  if (Number.isNaN(from.getTime())) throw new RangeError(`Fecha inválida: ${day}`);
  return { from, to: new Date(from.getTime() + DAY_MS) };
}

/** "19 dic 2026, 3:42 p. m." */
export function formatBogota(date: Date): string {
  const d = shifted(date);
  const h = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${h % 12 || 12}:${minutes} ${h < 12 ? "a. m." : "p. m."}`;
}

/** ("2026-12-19", "15:42") → "2026-12-19T15:42:00-05:00". `null` si algo no es válido. */
export function toBogotaIso(fecha: string | null | undefined, hora: string | null | undefined): string | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const time = hora ?? "12:00";
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const iso = `${fecha}T${time.padStart(5, "0")}:00-05:00`;
  const parsed = new Date(iso);
  // 2026-02-31 se corre a marzo: no es una fecha real.
  return Number.isNaN(parsed.getTime()) || bogotaDay(parsed) !== fecha ? null : iso;
}
