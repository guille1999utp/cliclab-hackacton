const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;

const groupThousands = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export const formatCop = (amount: number): string => {
  const sign = amount < 0 ? "-" : "";
  const absolute = Math.abs(amount);
  const integer = Math.floor(absolute);
  const cents = Math.round((absolute - integer) * 100);
  const integerPart = groupThousands(String(integer));
  return cents > 0 ? `${sign}$${integerPart},${String(cents).padStart(2, "0")}` : `${sign}$${integerPart}`;
};

export const toDate = (value: string | number | null | undefined): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? new Date(value) : null;
  const numeric = Number(value);
  if (/^\d+$/.test(value) && Number.isFinite(numeric)) return new Date(numeric);
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed);
};

export const formatBogotaTime = (value: string | number | Date | null | undefined): string => {
  const date = value instanceof Date ? value : toDate(value);
  if (date === null) return "";
  const bogota = new Date(date.getTime() - BOGOTA_OFFSET_MS);
  const hours24 = bogota.getUTCHours();
  const minutes = String(bogota.getUTCMinutes()).padStart(2, "0");
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const suffix = hours24 < 12 ? "a. m." : "p. m.";
  return `${hours12}:${minutes} ${suffix}`;
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const bogotaDayKey = (date: Date): string => {
  const bogota = new Date(date.getTime() - BOGOTA_OFFSET_MS);
  return `${bogota.getUTCFullYear()}-${bogota.getUTCMonth()}-${bogota.getUTCDate()}`;
};

export const formatBogotaDateTime = (value: string | number | null | undefined, now: Date = new Date()): string => {
  const date = toDate(value);
  if (date === null) return "";
  const time = formatBogotaTime(date);
  if (bogotaDayKey(date) === bogotaDayKey(now)) return time;
  const bogota = new Date(date.getTime() - BOGOTA_OFFSET_MS);
  return `${bogota.getUTCDate()} ${MONTHS[bogota.getUTCMonth()] ?? ""} · ${time}`;
};

const normalizeAmount = (raw: string): number | null => {
  const cleaned = raw.replace(/\s/g, "");
  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");
  let normalized: string;
  if (lastDot >= 0 && lastComma >= 0) {
    const decimalIsComma = lastComma > lastDot;
    const thousands = decimalIsComma ? /\./g : /,/g;
    normalized = cleaned.replace(thousands, "");
    if (decimalIsComma) normalized = normalized.replace(",", ".");
  } else if (lastComma >= 0 || lastDot >= 0) {
    const separator = lastComma >= 0 ? "," : ".";
    const parts = cleaned.split(separator);
    const tail = parts[parts.length - 1] ?? "";
    const isThousands = parts.length > 2 || tail.length === 3;
    normalized = isThousands ? parts.join("") : parts.join(".");
  } else {
    normalized = cleaned;
  }
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
};

export const extractAmount = (text: string): number | null => {
  const match = /\$\s?(\d[\d.,]*\d|\d)/.exec(text);
  if (match === null) return null;
  const digits = match[1];
  return digits === undefined ? null : normalizeAmount(digits);
};

export const formatBogotaLong = (value: string | number | null | undefined): string => {
  const date = toDate(value);
  if (date === null) return "";
  const bogota = new Date(date.getTime() - BOGOTA_OFFSET_MS);
  return `${bogota.getUTCDate()} de ${MONTHS[bogota.getUTCMonth()] ?? ""}. de ${bogota.getUTCFullYear()}, ${formatBogotaTime(date)}`;
};

export const bogotaDaysAgo = (days: number, now: Date = new Date()): string => {
  const bogota = new Date(now.getTime() - BOGOTA_OFFSET_MS - days * 24 * 60 * 60 * 1000);
  const month = String(bogota.getUTCMonth() + 1).padStart(2, "0");
  const day = String(bogota.getUTCDate()).padStart(2, "0");
  return `${bogota.getUTCFullYear()}-${month}-${day}`;
};
