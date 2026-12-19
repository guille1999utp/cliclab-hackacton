import { vi } from "vitest";

/** Catálogo inventado: el de verdad está en la base de datos y las pruebas no la tocan. */
const bank = (key: string, nombre: string, id: string, activo = true) => ({
  key,
  nombre,
  activo,
  color: "#000000",
  prioridad: 1,
  orden: 0,
  emailSenders: [`avisos-${id}.test`, `pagos@${id}.test`],
  smsSenders: [] as string[],
  smsKeywords: [nombre],
  appsAndroid: [`test.${id}.app`],
  pideUltimos4: false,
  updatedAt: new Date(0),
});

vi.mock("../src/banks/source.js", () => ({
  loadBanks: async () => [
    { ...bank("BANCOLOMBIA", "Bancolombia", "bancolombia"), smsSenders: ["11111"] },
    bank("NEQUI", "Nequi", "nequi"),
    { ...bank("DAVIPLATA", "DaviPlata", "daviplata"), smsSenders: ["22222"] },
    { ...bank("DAVIVIENDA", "Davivienda", "davivienda"), smsSenders: ["22222"] },
    { ...bank("BBVA", "BBVA Colombia", "bbva", false), smsKeywords: ["BBVA"], smsSenders: ["22222"] },
    bank("MOVII", "Movii", "movii", false),
  ],
}));
