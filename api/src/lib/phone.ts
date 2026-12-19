import { parsePhoneNumberFromString } from "libphonenumber-js/mobile";

/**
 * WhatsApp no siempre entrega el número como se marca: a México le mete un 1, a
 * Argentina un 9 y a Brasil le puede quitar el 9. Así el mismo celular queda igual
 * lo escriba el dueño en el panel o llegue en un mensaje.
 */
const SAME_PHONE: [RegExp, string][] = [
  [/^521(\d{10})$/, "52$1"],
  [/^54([1-8]\d{9})$/, "549$1"],
  [/^55(\d{2})([6-9]\d{7})$/, "55$19$2"],
];

/**
 * Celular de cualquier país, en dígitos con indicativo: "+52 55 1234 5678" → "525512345678".
 * Sin indicativo se asume Colombia: "300 123 4567" → "573001234567". `null` si no es un celular.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (/^3\d{9}$/.test(digits) && !input.trim().startsWith("+")) digits = `57${digits}`;
  for (const [from, to] of SAME_PHONE) digits = digits.replace(from, to);
  return parsePhoneNumberFromString(`+${digits}`)?.isValid() ? digits : null;
}

/** "573001234567" → "300 *** 4567"; de otro país, "*** 5678" */
export function maskPhone(phone: string): string {
  return phone.replace(/^57(3\d{2})\d{3}(\d{4})$/, "$1 *** $2").replace(/^\d+(\d{4})$/, "*** $1");
}
