/** Solo los 10 dígitos del celular, aunque peguen "+57 300 123 4567". */
export function cleanMobile(value: string): string {
  const digits = value.replace(/\D/g, "");
  return (digits.length > 10 && digits.startsWith("57") ? digits.slice(2) : digits).slice(0, 10);
}
export const isMobile = (digits: string) => /^3\d{9}$/.test(digits);
/** "3001234567" → "300 123 4567" mientras se escribe. */
export const spaceMobile = (digits: string) => [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(" ");
/** Número con indicativo, para leerlo: "12012283067" → "+1 (201) 228-3067". */
export function formatPhone(digits: string): string {
  const us = /^1(\d{3})(\d{3})(\d{4})$/.exec(digits);
  if (us) return `+1 (${us[1]}) ${us[2]}-${us[3]}`;
  return digits.startsWith("57") ? `+57 ${spaceMobile(digits.slice(2))}` : `+${digits}`;
}
