import { describe, expect, it } from "vitest";
import { bankForSender } from "../src/banks/catalog.js";
import { formatCop, parseCop } from "../src/lib/money.js";
import { normalizePhone } from "../src/lib/phone.js";
import { bogotaDay, bogotaDayRange, formatBogota, toBogotaIso } from "../src/lib/time.js";
import { withBusinessLock } from "../src/matching/lock.js";

describe("money", () => {
  it.each([
    ["$2,00", 2],
    ["$6.600,00", 6600],
    ["1.500.000", 1500000],
    ["25,00", 25],
    ["25.000,20", 25000.2],
    ["$1.500.000,00", 1500000],
    ["150.000", 150000],
    ["11,222,000", 11222000],
    ["Recibiste $45.000.", 45000],
    ["COP 1", 1],
  ])("parseCop(%s) = %d", (text, expected) => expect(parseCop(text)).toBe(expected));

  it.each(["", "sin monto", "$0", "0,00", null])("parseCop(%s) es null", (text) => expect(parseCop(text)).toBeNull());

  it("formatCop", () => {
    expect(formatCop(45000)).toBe("$45.000");
    expect(formatCop(146357.19)).toBe("$146.357,19");
    expect(formatCop(2)).toBe("$2");
  });
});

describe("time", () => {
  it("después de las 7 p. m. sigue siendo el mismo día en Bogotá", () => {
    const night = new Date("2026-12-20T02:30:00Z");
    expect(bogotaDay(night)).toBe("2026-12-19");
    expect(bogotaDayRange(night)).toEqual({ from: new Date("2026-12-19T05:00:00Z"), to: new Date("2026-12-20T05:00:00Z") });
  });
  it("formatBogota", () => {
    expect(formatBogota(new Date("2026-12-19T20:42:00Z"))).toBe("19 dic 2026, 3:42 p. m.");
    expect(formatBogota(new Date("2026-12-19T05:05:00Z"))).toBe("19 dic 2026, 12:05 a. m.");
  });
  it("toBogotaIso", () => {
    expect(toBogotaIso("2026-12-19", "15:42")).toBe("2026-12-19T15:42:00-05:00");
    expect(toBogotaIso("2026-02-31", "10:00")).toBeNull();
    expect(toBogotaIso(null, "10:00")).toBeNull();
  });
});

describe("banks", () => {
  it("reconoce dominios, subdominios y direcciones exactas", () => {
    expect(bankForSender("Bancolombia <alertas@an.dato-privado>")).toBe("BANCOLOMBIA");
    expect(bankForSender("dato-privado")).toBe("NEQUI");
  });
  it("rechaza remitentes que solo se parecen", () => {
    expect(bankForSender("x@falsodato-privado")).toBeNull();
    expect(bankForSender("dato-privado@gmail.com")).toBeNull();
    expect(bankForSender('"alertas@dato-privado" <ladron@gmail.com>')).toBeNull();
  });
});

describe("phone", () => {
  it("normaliza celulares colombianos", () => {
    expect(normalizePhone("300 123 4567")).toBe("573001234567");
    expect(normalizePhone("+57 300 123 4567")).toBe("573001234567");
    expect(normalizePhone("6023123456")).toBeNull();
  });
});

describe("withBusinessLock", () => {
  it("corre en fila por negocio y sigue después de un error", async () => {
    const log: string[] = [];
    const slow = withBusinessLock("a", async () => {
      await new Promise((r) => setTimeout(r, 20));
      log.push("1");
      throw new Error("x");
    });
    const next = withBusinessLock("a", async () => void log.push("2"));
    await expect(slow).rejects.toThrow("x");
    await next;
    expect(log).toEqual(["1", "2"]);
  });
});
