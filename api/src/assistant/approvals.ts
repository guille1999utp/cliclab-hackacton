import type { UIMessage } from "ai";

type Part = UIMessage["parts"][number];
/** Lo que se mira de una parte de herramienta, esté en el estado que esté. */
type ToolPart = { state?: string; output?: unknown; approval?: { id: string; approved?: boolean; reason?: string } };

export const pendingApprovals = (message: UIMessage | undefined): string[] =>
  message?.role === "assistant" ? message.parts.flatMap((p) => ((p as ToolPart).state === "approval-requested" ? [(p as ToolPart).approval!.id] : [])) : [];

/** Marca en el último mensaje lo que la persona contestó. `null` si esa tarjeta ya no está. */
export function applyApprovals(history: UIMessage[], decisions: { id: string; approved: boolean }[]): UIMessage[] | null {
  const last = history.at(-1);
  const pending = new Set(pendingApprovals(last));
  const valid = new Map(decisions.filter((d) => pending.has(d.id)).map((d) => [d.id, d.approved]));
  if (!last || !valid.size) return null;
  const parts = last.parts.map((raw) => {
    const p = raw as ToolPart;
    if (p.state !== "approval-requested") return raw;
    // Las que no contestó cuentan como «no».
    const approved = valid.get(p.approval!.id) ?? false;
    return { ...raw, state: "approval-responded", approval: { ...p.approval, approved, ...(approved ? {} : { reason: "La persona dijo que no." }) } } as Part;
  });
  return [...history.slice(0, -1), { ...last, parts }];
}

/**
 * Si escribe otra cosa con una tarjeta abierta, esa acción queda negada de una vez:
 * como ya viene otro mensaje detrás, el modelo necesita verla con su resultado.
 */
export function denyPending(history: UIMessage[]): UIMessage[] {
  const last = history.at(-1);
  if (!last || !pendingApprovals(last).length) return history;
  const parts = last.parts.map((raw) => {
    const p = raw as ToolPart;
    return p.state === "approval-requested" ? ({ ...raw, state: "output-denied", approval: { ...p.approval, approved: false, reason: "La persona siguió con otra cosa." } } as Part) : raw;
  });
  return [...history.slice(0, -1), { ...last, parts }];
}

const YES = new Set("si sii sip dale hazlo hagale hagalo listo ok okay okey va vale claro perfecto correcto confirmo confirmado adelante exacto eso bueno obvio deuna afirmativo procede apruebalo apruebalos confirmalo confirmalos registralo aceptar acepto".split(" "));
const FILLER = new Set("por favor porfa gracias pues ahi todo todos bien esta lo los la y ya de una".split(" "));

/** «sí», «dale pues», «ok listo»: escribirlo vale lo mismo que tocar el botón. */
export function isPlainYes(text: string): boolean {
  const words = text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 6 && words.some((w) => YES.has(w)) && words.every((w) => YES.has(w) || FILLER.has(w));
}

/** Los resultados grandes de turnos viejos no se reenvían: si los necesita, los vuelve a consultar. */
export function compactOld(messages: UIMessage[], keep = 4): UIMessage[] {
  return messages.map((m, i) => {
    if (i >= messages.length - keep || m.role !== "assistant") return m;
    const parts = m.parts.map((raw) => {
      const { state, output } = raw as ToolPart;
      if (state !== "output-available" || JSON.stringify(output).length <= 900) return raw;
      const short = Object.fromEntries(Object.entries(output as object).filter(([, v]) => v === null || typeof v !== "object"));
      return { ...raw, output: { ...short, nota: "Resultado viejo, resumido. Consulta otra vez si necesitas el detalle." } } as Part;
    });
    return { ...m, parts };
  });
}
