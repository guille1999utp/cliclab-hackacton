// Detección de saludo y de "quiero verificar un pago" (GUIA-WHATSAPP §4.3).

/** minúsculas, sin tildes, sin signos, espacios simples */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "holaaa" → "hola". Solo para el saludo: rompería raíces como "llego". */
function collapseRepeats(text: string): string {
  return text.replace(/(.)\1+/g, "$1");
}

const GREETING_PHRASES = [
  "buenos dias",
  "buen dia",
  "buenas tardes",
  "buenas noches",
  "que hubo",
  "que mas",
  "que tal",
  "como va",
  "como esta",
  "como amanecio",
].map(collapseRepeats);

const GREETING_WORDS = new Set(
  [
    "hola",
    "ola",
    "holi",
    "buenas",
    "hey",
    "quiubo",
    "saludos",
    "alo",
    "parce",
    "vecino",
    "vecina",
    "menu",
    "inicio",
    "ayuda",
  ].map(collapseRepeats),
);

export function isGreeting(text: string): boolean {
  const t = collapseRepeats(normalizeText(text));
  if (t === "" || t.length > 40) return false;
  const padded = ` ${t} `;
  if (GREETING_PHRASES.some((p) => padded.includes(` ${p} `))) return true;
  return t.split(" ").some((w) => GREETING_WORDS.has(w));
}

const VERIFY_ROOTS = [
  "verific",
  "valid",
  "confirm",
  "revis",
  "comprob",
  "pago",
  "pagu",
  "pagar",
  "transf",
  "consign",
  "abon",
  "deposit",
  "llego",
  "llega",
  "recibi",
  "nequi",
  "daviplata",
  "bancolombia",
  "bre b",
  "breb",
  "plata",
];

export function asksToVerify(text: string): boolean {
  const t = normalizeText(text);
  return VERIFY_ROOTS.some((root) => t.includes(root));
}
