const NUMBER = /\d(?:[\d.,']*\d)?/;

/**
 * Lee un monto como lo escriben los bancos de Colombia.
 * Un punto o coma final seguido de 1 o 2 dígitos son centavos; cualquier otro
 * separador es de miles. `null` si no hay número o no es mayor que cero.
 */
export function parseCop(text: string | null | undefined): number | null {
  const raw = text?.match(NUMBER)?.[0];
  if (!raw) return null;
  const cents = raw.match(/[.,](\d{1,2})$/);
  const whole = (cents ? raw.slice(0, -cents[0].length) : raw).replace(/\D/g, "");
  const value = Number(`${whole || "0"}.${cents?.[1] ?? "0"}`);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** 45000 → "$45.000" · 146357.19 → "$146.357,19" */
export function formatCop(value: number): string {
  const [whole = "0", cents = "00"] = Math.abs(value).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${value < 0 ? "-" : ""}$${grouped}${cents === "00" ? "" : `,${cents}`}`;
}
