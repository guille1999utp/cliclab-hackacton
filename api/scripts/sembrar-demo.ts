/**
 * Llena un negocio recién creado con un día de ventas inventado, para ver el panel con datos.
 * Uso, dentro de api/:  npx tsx scripts/sembrar-demo.ts correo@del.dueño
 * Solo agrega: si el negocio ya tiene pagos, no hace nada.
 */
import { prisma } from "../src/db.js";

const email = process.argv[2];
const business = email ? await prisma.business.findFirst({ where: { owner: { email } } }) : null;
if (!business) throw new Error("No hay un negocio con ese correo. Regístralo primero en el panel.");
const businessId = business.id;
if (await prisma.payment.count({ where: { businessId } })) throw new Error("Ese negocio ya tiene pagos. Usa uno recién creado.");

const PAYERS = ["Yurani Castaño", "Wilmer Ospina", "Diana Pulido", "Óscar Téllez", "Leidy Montoya", "Ferney Guzmán", "Paola Arbeláez", "Jhon Fredy Ríos", "Luz Dary Mejía", "Camilo Bernal", null];
const BANKS = [["NEQUI", "Nequi"], ["BANCOLOMBIA", "Bancolombia"], ["DAVIPLATA", "DaviPlata"], ["DAVIVIENDA", "Davivienda"]] as const;
const AMOUNTS = [38500, 12000, 64900, 7500, 145000, 23800, 52000, 18400, 96000, 31200];
const STATES = ["VERIFIED", "VERIFIED", "VERIFIED", "PENDING", "VERIFIED", "VERIFIED", "UNCONFIRMED", "VERIFIED", "NOT_FOUND"] as const;

const sender = { reportedByPhone: "573001112233", reportedByName: "Marcela Rojas" };
const payments = [];
for (let i = 0; i < 28; i++) {
  const at = new Date(Date.now() - (i * 9 + (i % 4) * 3 + 2) * 60_000);
  const state = STATES[i % STATES.length]!;
  const [bankKey, bankLabel] = BANKS[i % BANKS.length]!;
  const payerName = PAYERS[i % PAYERS.length] ?? null;
  const amount = AMOUNTS[(i * 7) % AMOUNTS.length]! + (i % 3) * 1000;
  const fromBank = state === "UNCONFIRMED";
  const payment = await prisma.payment.create({
    data: {
      businessId,
      amount,
      occurredAt: at,
      createdAt: at,
      payerName,
      bankLabel,
      status: fromBank ? "PENDING" : state,
      origin: fromBank ? "BANK" : "WHATSAPP",
      reference: fromBank ? null : `M${4471900 + i}`,
      verifiedAt: state === "VERIFIED" ? new Date(at.getTime() + 40_000) : null,
      ...(fromBank ? {} : sender),
    },
  });
  payments.push(payment);
  if (state !== "VERIFIED" && !fromBank) continue;
  await prisma.bankNotice.create({
    data: {
      businessId,
      channel: i % 2 ? "EMAIL" : "PUSH",
      providerId: `demo-${payment.id}`,
      bankKey,
      isIncome: true,
      kind: "INCOME_RECEIVED",
      amount,
      occurredAt: at,
      receivedAt: new Date(at.getTime() + 35_000),
      payerName,
      excerpt: `Recibiste $${amount.toLocaleString("es-CO")}${payerName ? ` de ${payerName}` : ""} en tu cuenta.`,
      status: fromBank ? "UNMATCHED" : "MATCHED",
      paymentId: payment.id,
    },
  });
}

const IGNORED = [
  ["STATEMENT_OR_BILL", "Tu extracto de diciembre ya está disponible."],
  ["OUTGOING", "Transferiste $50.000 desde tu cuenta."],
  ["MARKETING", "Estrena tarjeta con cupo aprobado."],
] as const;
for (const [kind, excerpt] of IGNORED) {
  await prisma.bankNotice.create({
    data: { businessId, channel: "EMAIL", providerId: `demo-${kind}-${businessId}`, bankKey: "BANCOLOMBIA", isIncome: false, kind, receivedAt: new Date(Date.now() - 3_600_000), excerpt, status: "IGNORED" },
  });
}

const [first, second] = payments;
await prisma.suspiciousAttempt.createMany({
  data: [
    {
      businessId,
      kind: "DUPLICATE",
      channel: "WHATSAPP",
      duplicateMatch: "SAME_REFERENCE",
      amount: first!.amount,
      payerName: first!.payerName,
      reference: first!.reference,
      bankLabel: first!.bankLabel,
      occurredAt: first!.occurredAt,
      originalPaymentId: first!.id,
      paymentId: first!.id,
      reason: "Este comprobante ya se había usado",
      ...sender,
    },
    { businessId, kind: "WRONG_DESTINATION", channel: "WHATSAPP", amount: 87000, payerName: "Brayan Sotelo", reference: "M4471850", bankLabel: "Nequi", occurredAt: second!.occurredAt, reason: "La transferencia es a una cuenta que no es tuya", ...sender },
    { businessId, kind: "NOT_FOUND", channel: "WHATSAPP", amount: 46000, bankLabel: "Bancolombia", occurredAt: second!.occurredAt, reason: "Tu banco no reportó este pago", ...sender },
  ],
});
console.log(`Listo: ${payments.length} pagos en «${business.name}».`);
await prisma.$disconnect();
