// Todos los mensajes del bot (GUIA-WHATSAPP §6). Cambiar textos aquí y en ningún otro lado.
import { formatBogota, formatCop } from "./contracts.js";
import { APP_NAME } from "../config.js";
import { links } from "./links.js";

export type OutMessage =
  | { kind: "text"; text: string }
  | {
      kind: "card";
      header: string;
      body: string;
      footer?: string;
      button: { text: string; url: string };
    };

const text = (t: string): OutMessage => ({ kind: "text", text: t });

function card(
  header: string,
  body: string,
  footer: string | undefined,
  buttonText: string,
  url: string,
): OutMessage {
  return { kind: "card", header, body, footer, button: { text: buttonText, url } };
}

/** Si la tarjeta falla al enviarse, se manda esto. */
export function cardAsText(m: Extract<OutMessage, { kind: "card" }>): string {
  const parts = [`*${m.header}*`, m.body];
  if (m.footer) parts.push(`_${m.footer}_`);
  parts.push(`${m.button.text}: ${m.button.url}`);
  return parts.join("\n\n");
}

// ── Bloque de datos ────────────────────────────────────────────────────────

export interface PaymentView {
  amount: number;
  payerName: string | null;
  bankLabel: string | null;
  occurredAt: Date;
  reference: string | null;
}

export function shortenReference(ref: string): string {
  return ref.length > 20 ? `…${ref.slice(-10)}` : ref;
}

export function dataBlock(v: PaymentView): string {
  const lines = [`💵 *Monto:* ${formatCop(v.amount)}`];
  lines.push(v.payerName ? `*Cliente:* ${v.payerName}` : `*Cliente:* _no aparece en el comprobante_`);
  if (v.bankLabel) lines.push(`*Banco:* ${v.bankLabel}`);
  lines.push(`*Fecha:* ${formatBogota(v.occurredAt)}`);
  if (v.reference) lines.push(`*Referencia:* ${shortenReference(v.reference)}`);
  return lines.join("\n");
}

const NAME_TIP = "Tip: escribe el nombre del cliente en la foto";
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

// ── 6.1 Antes del comprobante ──────────────────────────────────────────────

export function greeting(memberName: string, businessName: string): OutMessage {
  return text(
    `👋 *¡Hola, ${firstName(memberName)}!*\n\n` +
      `Soy el asistente de pagos de *${businessName}*.\n\n` +
      `Mándame la foto o la captura del comprobante y te digo al momento si la plata sí entró.\n\n` +
      `_Si son varios pagos, mándalos todos. Y si escribes el nombre del cliente en el pie de la foto, lo guardo con el pago._`,
  );
}

export function askForPhoto(memberName: string): OutMessage {
  return text(
    `🧾 *¡Claro, ${firstName(memberName)}! Te ayudo con ese pago*\n\n` +
      `Mándame la foto o la captura del comprobante y lo reviso de una.\n\n` +
      `_Solo imágenes. Si son varios, mándalos todos._`,
  );
}

const OFF_TOPIC = [
  ["🧾 *De eso no sé nada*", "Lo mío son los comprobantes: me mandas la foto, la leo y te digo si la plata entró."],
  ["🧾 *Soy de un solo oficio*", "Comprobantes y nada más. Ni el clima, ni chistes, ni consejos de vida."],
  ["🧾 *Ahí sí me corchaste*", "Yo solo sé una cosa: mirar un comprobante y decirte si el banco lo confirma."],
] as const;

export function offTopic(random = Math.random): OutMessage {
  const [title, body] = OFF_TOPIC[Math.floor(random() * OFF_TOPIC.length)] ?? OFF_TOPIC[0];
  return text(`${title}\n\n${body}\n\n_Mándame la foto de un pago y me pongo a trabajar._`);
}

export function unregisteredNumber(): OutMessage {
  return card(
    "🔒 Este número no está registrado",
    `No encuentro este número en ningún negocio de ${APP_NAME}, así que todavía no puedo revisar tus pagos. Si eres el dueño, registra tu negocio; si eres cajero, pídele al dueño que agregue tu número.`,
    "Es gratis y toma un minuto",
    "Registrarme",
    links.register(),
  );
}

/** Texto del botón nativo «Compartir número» (WhatsApp pone el botón). */
export function shareNumberRequest(): string {
  return `🔒 *No veo tu número*\n\nTienes nombre de usuario en WhatsApp y por eso tu número me llega oculto. Toca el botón para compartirlo y así sé de qué negocio eres.\n\nDespués vuelve a mandarme el comprobante.`;
}

export function audioNotSupported(): OutMessage {
  return text(`🎧 *Por ahora no escucho audios*\n\nMándame la foto del comprobante y lo reviso.`);
}

// ── 6.2 Formato no válido / 6.3 La IA no pudo usar la imagen ───────────────

const example = (header: string, body: string, footer: string) =>
  card(header, body, footer, "Ver ejemplo", links.receiptHelp());

export const formatErrors = {
  document: () =>
    example(
      "📄 Eso llegó como archivo",
      "WhatsApp me lo entregó como documento y no como imagen, así que no lo puedo abrir.",
      "Adjunta desde Galería o Fotos, no desde Documento",
    ),
  gif: () =>
    example("🎞️ Un GIF no me sirve", "Se mueve, y no sé cuál cuadro leer.", "Mándame una captura de pantalla fija"),
  unknown: () =>
    example(
      "📸 Ese formato no lo reconozco",
      "Solo leo imágenes JPG, PNG, WebP y HEIC.",
      "Una captura de pantalla normal siempre funciona",
    ),
};

export type ImageProblem = "borrosa" | "lejana" | "oscura" | "reflejo" | "cortada" | "tapada";

const PROBLEMS: Record<ImageProblem, [string, string, string]> = {
  borrosa: ["🔎 La foto salió movida", "Las letras quedaron desenfocadas y no las alcanzo a leer.", "Apoya el celular y espera un segundo antes de tomarla"],
  lejana: ["🔎 La foto está muy lejos", "Los datos quedan tan pequeños que no se distinguen.", "Acércate hasta que la pantalla llene la foto"],
  oscura: ["🔎 La foto quedó muy oscura", "No se alcanza a ver el texto.", "Sube el brillo o busca mejor luz"],
  reflejo: ["🔎 Hay un reflejo encima", "La luz tapa parte de los datos.", "Gira el celular para que la luz no pegue de frente"],
  cortada: ["🔎 La foto quedó recortada", "Falta un pedazo del comprobante.", "Que entre completo, del monto a la referencia"],
  tapada: ["🔎 Algo tapa el comprobante", "Un dedo o una notificación cubre los datos.", "Revisa que no quede nada encima"],
};

/** whatISee sirve si es una frase corta y normal; si no, se usa la frase genérica. */
function usableWhatISee(whatISee: string | null): string | null {
  if (!whatISee) return null;
  const t = whatISee.trim().replace(/[.\s]+$/, "");
  const words = t.split(/\s+/).length;
  if (words < 2 || words > 12 || t.length > 80 || /[{}<>*_`]/.test(t)) return null;
  return t.charAt(0).toLowerCase() + t.slice(1);
}

export const readingErrors = {
  notReceipt: (whatISee: string | null) => {
    const seen = usableWhatISee(whatISee);
    return example(
      "🤔 Eso no es un comprobante",
      seen
        ? `Lo que veo es ${seen}, no la pantalla de un banco.`
        : "No veo el monto ni el número de una transferencia.",
      "Mándame la pantalla donde el banco confirma el envío",
    );
  },
  unreadable: (problem: ImageProblem | null) => {
    if (problem && PROBLEMS[problem]) return example(...PROBLEMS[problem]);
    return example(
      "🔎 No alcanzo a ver qué me mandaste",
      "La imagen no se distingue lo suficiente.",
      "Mejor una captura que una foto a la pantalla",
    );
  },
  notCompleted: () =>
    example(
      "⚠️ Esa transferencia no se ha hecho",
      "Es la pantalla de antes de confirmar: todavía tiene los botones de enviar o cancelar.",
      "Necesito la del visto verde y el número de comprobante",
    ),
  testMode: () =>
    example(
      "⚠️ Ese comprobante es de prueba",
      "Dice modo prueba o demo, así que no es un pago real.",
      "Mándame el comprobante del pago real",
    ),
  noAmount: () =>
    example(
      "🔎 No veo el valor del pago",
      "Se ve el comprobante, pero la cifra no se distingue.",
      "Que el monto quede completo y enfocado",
    ),
};

// ── 6.4 Veredicto ──────────────────────────────────────────────────────────

const IMAGE_NOT_SAVED =
  "\n\nNo alcancé a guardar la imagen. Si me la reenvías, la adjunto a este pago.";

export function verified(
  paymentId: string,
  v: PaymentView,
  opts: { manual?: boolean; imageNotSaved?: boolean } = {},
): OutMessage {
  const header = opts.manual ? "✅ Pago verificado a mano" : "✅ Pago verificado";
  const intro = opts.manual
    ? "Lo aprobaron en el panel, sin aviso del banco."
    : "Tu banco ya avisó este pago y el comprobante coincide.";
  return card(
    header,
    `${intro}\n\n${dataBlock(v)}${opts.imageNotSaved ? IMAGE_NOT_SAVED : ""}`,
    v.payerName ? undefined : NAME_TIP,
    "Ver detalle",
    links.paymentDetail(paymentId),
  );
}

export function pending(paymentId: string, v: PaymentView, opts: { imageNotSaved?: boolean } = {}): OutMessage {
  return card(
    "⏳ Falta la confirmación del banco",
    `El pago quedó anotado.\n\n${dataBlock(v)}\n\nA veces el banco tarda unos minutos. Apenas confirme, te escribo por aquí.${
      opts.imageNotSaved ? IMAGE_NOT_SAVED : ""
    }`,
    v.payerName ? undefined : NAME_TIP,
    "Ver detalle",
    links.paymentDetail(paymentId),
  );
}

export interface OriginalView {
  paymentId: string;
  amount: number;
  occurredAt: Date;
  reference: string | null;
  registeredAt: Date;
}

export function duplicate(original: OriginalView, certain: boolean): OutMessage {
  const lines = [
    `💵 *Monto:* ${formatCop(original.amount)}`,
    `*Fecha:* ${formatBogota(original.occurredAt)}`,
  ];
  if (original.reference) lines.push(`*Referencia:* ${shortenReference(original.reference)}`);
  const closing = `Lo registraron el ${formatBogota(original.registeredAt)}. No lo sumé otra vez, así que la caja no queda inflada.`;
  return card(
    certain ? "🔁 Este pago ya estaba registrado" : "🔁 Parece que este pago ya estaba",
    `${lines.join("\n")}\n\n${closing}${certain ? "" : "\n\nQuedó en Sospechosos para que el dueño lo revise."}`,
    undefined,
    "Ver detalle",
    links.paymentDetail(original.paymentId),
  );
}

export function wrongDestination(
  attemptId: string,
  destination: string,
  businessName: string,
  v: PaymentView,
): OutMessage {
  return card(
    "🚫 Ese pago fue a otra cuenta",
    `El comprobante dice que la plata llegó a ${destination}, y esa no es una cuenta de ${businessName}.\n\n${dataBlock(v)}`,
    "No entregues el pedido hasta revisarlo",
    "Ver detalle",
    links.suspiciousDetail(attemptId),
  );
}

export function receiptAttached(): OutMessage {
  return text("✅ *Comprobante guardado*");
}

export function unexpectedError(): OutMessage {
  return text(`🛠️ *No pude revisar este comprobante*\n\nAlgo falló de nuestro lado. Mándamelo otra vez en un minuto.`);
}

// ── 6.5 Avisos posteriores (por eventos) ───────────────────────────────────

export function alreadyEntered(paymentId: string, v: PaymentView): OutMessage {
  return card(
    "✅ Ya entró",
    `El banco confirmó el pago.\n\n${dataBlock(v)}`,
    undefined,
    "Ver detalle",
    links.paymentDetail(paymentId),
  );
}

export function notConfirmed(paymentId: string, v: PaymentView): OutMessage {
  return card(
    "⚠️ Pago no confirmado",
    `Pasó la espera y el banco no ha reportado este pago. Mejor no entregues el pedido hasta confirmarlo.\n\n${dataBlock(v)}`,
    "Si sí entró, el dueño lo puede aprobar en el panel",
    "Ver detalle",
    links.paymentDetail(paymentId),
  );
}
