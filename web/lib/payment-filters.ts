import { bogotaDay } from "./format";
import type { PaymentFilter } from "./types";

export type StatusTab = "ALL" | PaymentFilter;

export interface PaymentFilters {
  status: StatusTab;
  from: string | null;
  to: string | null;
  /** Claves de `GET /banks`. Vacío = todos. */
  banks: string[];
  min: number | null;
  max: number | null;
}

export const NO_FILTERS: PaymentFilters = { status: "ALL", from: null, to: null, banks: [], min: null, max: null };

export const STATUS: { value: StatusTab; label: string }[] = [
  { value: "ALL", label: "Todos" },
  { value: "VERIFIED", label: "Verificados" },
  { value: "PENDING", label: "Esperando al banco" },
  { value: "UNCONFIRMED", label: "Sin comprobante" },
  { value: "NOT_FOUND", label: "No encontrados" },
];

export type DatePreset = "all" | "today" | "yesterday" | "week" | "custom";
export const DATES: { value: DatePreset; label: string }[] = [
  { value: "all", label: "Siempre" },
  { value: "today", label: "Hoy" },
  { value: "yesterday", label: "Ayer" },
  { value: "week", label: "7 días" },
  { value: "custom", label: "Elegir" },
];

type Range = Pick<PaymentFilters, "from" | "to">;

export function rangeOf(preset: Exclude<DatePreset, "custom">): Range {
  const today = bogotaDay();
  if (preset === "all") return { from: null, to: null };
  if (preset === "today") return { from: today, to: today };
  if (preset === "yesterday") return { from: bogotaDay(-1), to: bogotaDay(-1) };
  return { from: bogotaDay(-6), to: today };
}

export function presetOf({ from, to }: Range): DatePreset {
  const hit = (["all", "today", "yesterday", "week"] as const).find((p) => {
    const range = rangeOf(p);
    return range.from === from && range.to === to;
  });
  return hit ?? "custom";
}

const amount = (value: string | null) => (value && /^\d{1,12}$/.test(value) ? Number(value) : null);

export const readFilters = (get: (key: string) => string | null): PaymentFilters => ({
  status: STATUS.find((s) => s.value === get("estado"))?.value ?? "ALL",
  from: get("desde"),
  to: get("hasta"),
  banks: get("banco")?.split(",").filter(Boolean) ?? [],
  min: amount(get("min")),
  max: amount(get("max")),
});

/** Los filtros como van en la URL del panel. */
export const toUrl = (f: PaymentFilters): Record<string, string | null> => ({
  estado: f.status === "ALL" ? null : f.status,
  desde: f.from,
  hasta: f.to,
  banco: f.banks.join(",") || null,
  min: f.min === null ? null : String(f.min),
  max: f.max === null ? null : String(f.max),
});

/** Los filtros como los espera `GET /payments`. */
export function toQuery(f: PaymentFilters, q: string, page: number, pageSize: number): string {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (f.status !== "ALL") query.set("status", f.status);
  if (q) query.set("q", q);
  if (f.from) query.set("from", f.from);
  if (f.to) query.set("to", f.to);
  if (f.banks.length) query.set("bank", f.banks.join(","));
  if (f.min !== null) query.set("min", String(f.min));
  if (f.max !== null) query.set("max", String(f.max));
  return query.toString();
}

export const countFilters = (f: PaymentFilters) => [f.status !== "ALL", f.from || f.to, f.banks.length, f.min !== null || f.max !== null].filter(Boolean).length;
