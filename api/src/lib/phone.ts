/** "300 123 4567" → "573001234567". `null` si no es un celular colombiano. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  const full = /^3\d{9}$/.test(digits) ? `57${digits}` : digits;
  return /^573\d{9}$/.test(full) ? full : null;
}

/** "573001234567" → "300 *** 4567" */
export function maskPhone(phone: string): string {
  const local = phone.replace(/^57/, "");
  return `${local.slice(0, 3)} *** ${local.slice(-4)}`;
}
