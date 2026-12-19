import { describe, expect, it } from "vitest";
import { couldBeLateNotice, normalizeReference, pickMatch, type MoneyFacts } from "../src/matching/rules.js";

const facts = (time: string, extra: Partial<MoneyFacts> = {}): MoneyFacts => ({
  amount: 45000,
  occurredAt: new Date(time.includes("T") ? time : `2026-12-19T${time}:00-05:00`),
  reference: null,
  last4: null,
  ...extra,
});

describe("reglas del cruce", () => {
  const receipt = facts("15:40");

  it("cruza el mismo monto el mismo día y gana la hora más cercana", () => {
    const near = facts("15:41");
    expect(pickMatch(receipt, [facts("09:00"), near, facts("18:00")])).toBe(near);
  });

  it("exige el monto al centavo", () => {
    expect(pickMatch(receipt, [facts("15:41", { amount: 45000.01 })])).toBeNull();
  });

  it("no cruza entre días de Bogotá, aunque en UTC sean el mismo", () => {
    expect(pickMatch(facts("23:59"), [facts("2026-12-20T00:01:00-05:00")])).toBeNull();
    expect(pickMatch(facts("18:30"), [facts("19:30")])).not.toBeNull();
  });

  it("la misma referencia gana sin mirar la hora; una distinta descarta", () => {
    const target = facts("15:40", { reference: "M-12345" });
    const same = facts("08:00", { reference: "m12345" });
    expect(pickMatch(target, [facts("15:41"), same])).toBe(same);
    expect(pickMatch(target, [facts("15:41", { reference: "M99999" })])).toBeNull();
  });

  it("el destino solo impide el cruce cuando los dos se saben", () => {
    const target = facts("15:40", { last4: "4821" });
    expect(pickMatch(target, [facts("15:41", { last4: "1111" })])).toBeNull();
    expect(pickMatch(target, [facts("15:41", { last4: "821" })])).not.toBeNull();
    expect(pickMatch(target, [facts("15:41", { last4: "11" })])).not.toBeNull();
    expect(pickMatch(target, [facts("15:41")])).not.toBeNull();
  });

  it("una referencia muy corta no identifica nada", () => {
    expect(normalizeReference("a-1")).toBeNull();
    expect(normalizeReference(" ab-12 ")).toBe("AB12");
  });

  it("un aviso posterior a la marca no confirma un pago no encontrado", () => {
    const marked = new Date("2026-12-19T20:00:00Z");
    expect(couldBeLateNotice(new Date("2026-12-19T20:01:30Z"), marked)).toBe(true);
    expect(couldBeLateNotice(new Date("2026-12-19T22:00:00Z"), marked)).toBe(false);
  });
});
