import { Metadata, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/mobile";

export const PHONE_ERROR = "Revisa el celular y el país.";

/** "+573001234567" → si es un celular de verdad en su país. La misma regla del API. */
export const isMobile = (value: string) => Boolean(parsePhoneNumberFromString(value)?.isValid());

// `type` existe en la metadata «mobile», pero sus tipos no lo declaran.
interface MobilePlan {
  type(name: "MOBILE"): { possibleLengths(): number[] } | undefined;
  possibleLengths(): number[];
  nationalPrefix(): string | undefined;
}

/** Corta lo que pase del largo de un celular de ese país. Lo pegado con indicativo se deja pasar. */
export function clampMobile(text: string, country: CountryCode): string {
  if (text.trimStart().startsWith("+")) return text;
  const metadata = new Metadata();
  metadata.selectNumberingPlan(country);
  const plan = metadata.numberingPlan as unknown as MobilePlan;
  const prefix = plan.nationalPrefix();
  const digits = text.replace(/\D/g, "");
  let left = Math.max(...(plan.type("MOBILE") ?? plan).possibleLengths());
  if (prefix && digits.startsWith(prefix)) left += prefix.length;
  if (digits.length <= left) return text;
  return text.replace(/\d/g, (d) => (left-- > 0 ? d : "")).trimEnd();
}

/** Número con indicativo, para leerlo: "12012283067" → "+1 (201) 228-3067". */
export function formatPhone(digits: string): string {
  const us = /^1(\d{3})(\d{3})(\d{4})$/.exec(digits);
  if (us) return `+1 (${us[1]}) ${us[2]}-${us[3]}`;
  const co = /^57(\d{3})(\d{3})(\d{4})$/.exec(digits);
  return co ? `+57 ${co[1]} ${co[2]} ${co[3]}` : `+${digits}`;
}
