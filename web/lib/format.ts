const TZ = "America/Bogota";

const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { timeZone: TZ, ...options });
const timeFmt = part({ hour: "numeric", minute: "2-digit", hour12: true });
const dayFmt = part({ day: "numeric", month: "short" });
const yearFmt = part({ year: "numeric" });
const longFmt = part({ weekday: "long", day: "numeric", month: "long" });
const isoFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });

/** 45000 → "$45.000" · 146357.19 → "$146.357,19" */
export function formatCop(value: number): string {
  const decimals = Number.isInteger(value) ? 0 : 2;
  return `$${new Intl.NumberFormat("es-CO", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: "always" }).format(value)}`;
}

/** "$1,2 M" para ejes y espacios chicos. */
export function formatShort(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  return value >= 1000 ? `$${Math.round(value / 1000)} mil` : `$${value}`;
}

export const formatTime = (iso: string) => timeFmt.format(new Date(iso));

/** "19 dic, 3:42 p. m."; con año solo si no es el actual. */
export function formatBogota(iso: string): string {
  const date = new Date(iso);
  const year = yearFmt.format(date);
  return `${dayFmt.format(date)}${year === yearFmt.format(new Date()) ? "" : ` ${year}`}, ${timeFmt.format(date)}`;
}

/** "sábado, 19 de diciembre" */
export const formatLongDay = (date = new Date()) => longFmt.format(date);

/** "2026-12-19" en Bogotá, con corrimiento de días. */
export const bogotaDay = (offsetDays = 0) => isoFmt.format(new Date(Date.now() + offsetDays * 86_400_000));

/** "hace 3 min" hasta una hora; después la hora; otro día, la fecha. */
export function timeAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return "nunca";
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 10) return "ahora";
  if (seconds < 60) return `hace ${seconds} s`;
  if (seconds < 3600) return `hace ${Math.floor(seconds / 60)} min`;
  return isoFmt.format(new Date(iso)) === isoFmt.format(new Date(now)) ? `a las ${formatTime(iso)}` : formatBogota(iso);
}

/** "573001234567" → "300 *** 4567"; de otro país, "*** 5678" */
export function maskPhone(phone: string | null): string {
  if (!phone) return "";
  return phone.replace(/^57(3\d{2})\d{3}(\d{4})$/, "$1 *** $2").replace(/^\d+(\d{4})$/, "*** $1");
}

/** "2026-12-19" → "19 de dic": un día suelto, sin hora. */
export const formatDay = (day: string) => dayFmt.format(new Date(`${day}T12:00:00-05:00`));

/** Con mayúscula inicial, aunque lo hayan escrito en minúscula. */
export const firstName = (name: string) => {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toLocaleUpperCase("es") + first.slice(1);
};
