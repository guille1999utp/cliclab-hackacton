import { z } from "zod";
import { bogotaDay, bogotaDayRange } from "../lib/time.js";
import { day } from "../routes/query.js";

/** Los períodos los calcula el servidor: los modelos se equivocan restando fechas. */
const PERIODS = ["hoy", "ayer", "esta_semana", "semana_pasada", "ultimos_7_dias", "este_mes", "mes_pasado", "ultimos_30_dias", "siempre", "personalizado"] as const;

export const periodInput = {
  periodo: z.enum(PERIODS).describe("El tiempo del que habla la persona. La semana va de lunes a domingo. `personalizado` exige desde y hasta."),
  desde: day.optional().describe("Solo con personalizado. AAAA-MM-DD."),
  hasta: day.optional().describe("Solo con personalizado, incluido. AAAA-MM-DD."),
};

export interface Period {
  label: string;
  /** Días calendario de Bogotá, los dos incluidos. `null` = sin límite. */
  desde: string | null;
  hasta: string | null;
  range: { gte?: Date; lt?: Date };
  /** El mismo tramo, justo antes. Si el período va a medias, se corta a la misma altura. */
  previous: { label: string; range: { gte: Date; lt: Date } } | null;
}

const DAY_MS = 24 * 60 * 60_000;
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const at = (d: string) => new Date(`${d}T12:00:00Z`);
export const addDays = (d: string, n: number) => new Date(at(d).getTime() + n * DAY_MS).toISOString().slice(0, 10);
const monthStart = (d: string, shift = 0) => {
  const date = at(d);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + shift, 1, 12)).toISOString().slice(0, 10);
};
/** «lunes 14 de diciembre» */
export const dayName = (d: string) => `${WEEKDAYS[at(d).getUTCDay()]} ${at(d).getUTCDate()} de ${MONTHS[at(d).getUTCMonth()]}`;
export const weekday = (d: string) => WEEKDAYS[at(d).getUTCDay()]!;

export function resolvePeriod(input: { periodo: (typeof PERIODS)[number]; desde?: string; hasta?: string }, now = new Date()): Period {
  const today = bogotaDay(now);
  const monday = addDays(today, -((at(today).getUTCDay() + 6) % 7));
  const build = (label: string, desde: string, hasta: string, shift: number | "mes", before: string): Period => {
    const gte = bogotaDayRange(desde).from;
    const lt = bogotaDayRange(hasta).to;
    const running = hasta >= today && desde <= today;
    const end = running ? new Date(Math.min(now.getTime(), lt.getTime())) : lt;
    let previous: { gte: Date; lt: Date };
    if (shift === "mes") {
      const start = bogotaDayRange(monthStart(desde, -1)).from;
      previous = { gte: start, lt: running ? new Date(Math.min(start.getTime() + (end.getTime() - gte.getTime()), gte.getTime())) : gte };
    } else previous = { gte: new Date(gte.getTime() - shift * DAY_MS), lt: new Date(end.getTime() - shift * DAY_MS) };
    return { label, desde, hasta, range: { gte, lt }, previous: { label: before, range: previous } };
  };
  switch (input.periodo) {
    case "hoy":
      return build("hoy", today, today, 1, "ayer a esta misma hora");
    case "ayer":
      return build("ayer", addDays(today, -1), addDays(today, -1), 1, "anteayer");
    case "esta_semana":
      return build("esta semana", monday, today, 7, "la semana pasada a esta altura");
    case "semana_pasada":
      return build("la semana pasada", addDays(monday, -7), addDays(monday, -1), 7, "la semana anterior a esa");
    case "ultimos_7_dias":
      return build("los últimos 7 días", addDays(today, -6), today, 7, "los 7 días anteriores");
    case "este_mes":
      return build("este mes", monthStart(today), today, "mes", "el mes pasado a esta altura");
    case "mes_pasado":
      return build("el mes pasado", monthStart(today, -1), addDays(monthStart(today), -1), "mes", "el mes anterior a ese");
    case "ultimos_30_dias":
      return build("los últimos 30 días", addDays(today, -29), today, 30, "los 30 días anteriores");
    case "siempre":
      return { label: "desde el comienzo", desde: null, hasta: null, range: {}, previous: null };
    case "personalizado": {
      if (!input.desde && !input.hasta) throw new PeriodError("Con personalizado van las fechas desde y hasta.");
      const a = input.desde ?? input.hasta!;
      const b = input.hasta ?? input.desde!;
      const [desde, hasta] = a <= b ? [a, b] : [b, a];
      const days = Math.round((at(hasta).getTime() - at(desde).getTime()) / DAY_MS) + 1;
      return build(desde === hasta ? `el ${dayName(desde)}` : `del ${dayName(desde)} al ${dayName(hasta)}`, desde, hasta, days, days === 1 ? "el día anterior" : `los ${days} días anteriores`);
    }
  }
}

export class PeriodError extends Error {}
