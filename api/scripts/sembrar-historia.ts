/**
 * Le agrega a un negocio de prueba semanas de ventas inventadas, para ver comparaciones y gráficas.
 * Uso, dentro de api/:  npx tsx scripts/sembrar-historia.ts correo@del.dueño [días]
 * No toca el día de hoy. Si el negocio ya tiene pagos de días anteriores, no hace nada.
 */
import { prisma } from "../src/db.js";
import { bogotaDay } from "../src/lib/time.js";

const email = process.argv[2];
const days = Number(process.argv[3] ?? 45);
const business = email ? await prisma.business.findFirst({ where: { owner: { email } } }) : null;
if (!business) throw new Error("No hay un negocio con ese correo.");
const today = new Date(`${bogotaDay()}T00:00:00-05:00`);
if (await prisma.payment.count({ where: { businessId: business.id, occurredAt: { lt: today } } })) throw new Error("Ese negocio ya tiene pagos de otros días.");

const PAYERS = ["Yurani Castaño", "Wilmer Ospina", "Diana Pulido", "Óscar Téllez", "Leidy Montoya", "Ferney Guzmán", "Paola Arbeláez", "Jhon Fredy Ríos", "Luz Dary Mejía", "Camilo Bernal"];
const BANKS = ["Nequi", "Nequi", "Nequi", "Bancolombia", "Bancolombia", "DaviPlata", "Davivienda"];
const AMOUNTS = [7500, 12000, 18400, 23800, 31200, 38500, 52000, 64900, 96000];
/** Domingo a sábado: el fin de semana se vende más. */
const PER_DAY = [17, 11, 12, 13, 15, 20, 23];
/** Siempre los mismos números, para que dos corridas den lo mismo. */
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!;

const data = [];
for (let back = days; back > 0; back--) {
  const day = new Date(today.getTime() - back * 86_400_000);
  const count = Math.round(PER_DAY[day.getUTCDay()]! * (0.85 + random() * 0.3) * (1 + (days - back) / (days * 4)));
  for (let i = 0; i < count; i++) {
    const at = new Date(day.getTime() + (8 + random() * 12) * 3_600_000);
    const roll = random();
    const fromBank = roll > 0.88 && roll <= 0.95;
    const missing = roll > 0.95;
    data.push({
      businessId: business.id,
      amount: pick(AMOUNTS) + Math.floor(random() * 5) * 1000,
      occurredAt: at,
      createdAt: at,
      payerName: pick(PAYERS),
      bankLabel: pick(BANKS),
      status: missing ? ("NOT_FOUND" as const) : fromBank ? ("PENDING" as const) : ("VERIFIED" as const),
      origin: fromBank ? ("BANK" as const) : ("WHATSAPP" as const),
      reference: fromBank ? null : `H${880000 + data.length}`,
      verifiedAt: missing || fromBank ? null : new Date(at.getTime() + 40_000),
      ...(fromBank ? {} : { reportedByPhone: "573001112233", reportedByName: "Marcela Rojas" }),
    });
  }
}
await prisma.payment.createMany({ data });
console.log(`Listo: ${data.length} pagos en ${days} días de «${business.name}».`);
await prisma.$disconnect();
