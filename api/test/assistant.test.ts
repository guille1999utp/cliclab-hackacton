import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import { applyApprovals, denyPending, isPlainYes, pendingApprovals } from "../src/assistant/approvals.js";
import { resolvePeriod } from "../src/assistant/period.js";

const card = (id: string): UIMessage =>
  ({ id: "m1", role: "assistant", parts: [{ type: "dynamic-tool", toolName: "registrar_ingreso", toolCallId: "c1", state: "approval-requested", input: {}, approval: { id } }] }) as unknown as UIMessage;

describe("confirmaciones del asistente", () => {
  it("«sí» vale como el botón, otra frase no", () => {
    for (const yes of ["sí", "Sí, dale", "ok listo", "hágale pues"]) expect(isPlainYes(yes)).toBe(true);
    for (const no of ["no", "sí pero cámbiale el monto", "dime cuánto vendí hoy", ""]) expect(isPlainYes(no)).toBe(false);
  });
  it("solo se aprueba lo que está pendiente", () => {
    expect(pendingApprovals(card("a1"))).toEqual(["a1"]);
    expect(pendingApprovals(applyApprovals([card("a1")], [{ id: "a1", approved: true }])!.at(-1))).toEqual([]);
  });
  it("seguir con otra cosa niega la tarjeta abierta", () => {
    const [denied] = denyPending([card("a1")]);
    expect((denied!.parts[0] as { state: string }).state).toBe("output-denied");
  });
});

describe("períodos del asistente", () => {
  it("cada uno trae con qué compararse, menos «siempre»", () => {
    for (const periodo of ["hoy", "ayer", "esta_semana", "semana_pasada", "este_mes", "mes_pasado"] as const) {
      const p = resolvePeriod({ periodo });
      expect(p.desde! <= p.hasta!).toBe(true);
      expect(p.previous).toBeTruthy();
    }
    expect(resolvePeriod({ periodo: "siempre" }).previous).toBeFalsy();
  });
});
