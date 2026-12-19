import type { Payment } from "@prisma/client";
import { z } from "zod";
import { bankByKey, banks } from "../banks/catalog.js";
import { prisma } from "../db.js";
import { HttpError } from "../lib/http-error.js";
import { formatCop } from "../lib/money.js";
import { normalizePhone } from "../lib/phone.js";
import { bogotaDay, bogotaDayRange, formatBogota, toBogotaIso } from "../lib/time.js";
import { withBusinessLock } from "../matching/lock.js";
import { approvePayment } from "../payments/actions.js";
import { statusOf } from "../payments/filters.js";
import { day } from "../routes/query.js";
import { toPayment, toSuspicious, withPayments } from "../routes/serialize.js";
import { tool, ToolError } from "./define.js";
import { STATUS_LABEL } from "./read-tools.js";

const ids = z.array(z.string()).min(1).max(30).transform((list) => [...new Set(list)]);
const nameOf = (p: Pick<Payment, "payerName">) => p.payerName ?? "Sin nombre";

async function paymentsById(businessId: string, list: string[]) {
  const found = await prisma.payment.findMany({ where: { businessId, id: { in: list } } });
  if (found.length !== list.length) throw new ToolError("Alguno de esos pagos no existe. Búscalos otra vez con buscar_pagos.");
  return found;
}

const approve = tool({
  name: "aprobar_pagos",
  description: "Confirma a mano uno o varios pagos: quedan verificados. Para «confirma este pago», «verifica estos a mano». Necesita los ids de buscar_pagos.",
  input: z.object({ ids }),
  write: true,
  preview: async (input, { business }) => {
    const list = await paymentsById(business.id, input.ids);
    const open = list.filter((p) => p.status !== "VERIFIED");
    if (!open.length) throw new ToolError("Esos pagos ya estaban verificados.");
    return [`Verificar ${open.length === 1 ? "este pago" : `estos ${open.length} pagos, ${formatCop(open.reduce((n, p) => n + p.amount.toNumber(), 0))} en total`}`, ...open.map((p) => `${formatCop(p.amount.toNumber())} de ${nameOf(p)}: ${STATUS_LABEL[statusOf(p)]} → Verificado`)];
  },
  run: async (input, { business }) => {
    const list = await paymentsById(business.id, input.ids);
    const done: Payment[] = [];
    for (const p of list) {
      if (p.status === "VERIFIED") continue;
      try {
        done.push(await approvePayment(business.id, p.id, "Aprobado a mano desde el asistente."));
      } catch (err) {
        // Alguien más lo verificó en el entretanto: ya está como se pedía.
        if (!(err instanceof HttpError && err.code === "ALREADY_VERIFIED")) throw err;
      }
    }
    return { ok: true, aprobados: done.length, pagos: done.map(toPayment) };
  },
});

const incomeInput = z.object({
  monto: z.number().positive().max(1e12 - 1).describe("Pesos colombianos. «50 mil» = 50000, «1.2 palos» = 1200000."),
  quien: z.string().trim().max(80).optional().describe("Quién pagó. Solo si lo dijo."),
  medio: z.string().trim().max(40).optional().describe("Clave del banco (NEQUI, BANCOLOMBIA…) o «Efectivo». Solo si lo dijo."),
  referencia: z.string().trim().max(60).optional(),
  fecha: day.optional().describe("AAAA-MM-DD. Sin ella, hoy."),
  hora: z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/).optional().describe("HH:MM en 24 horas. Sin ella, ahora."),
});

function incomeFacts(input: z.infer<typeof incomeInput>) {
  const today = bogotaDay();
  const date = input.fecha ?? today;
  const at = date === today && !input.hora ? new Date() : new Date(toBogotaIso(date, input.hora)!);
  if (at.getTime() > Date.now() + 60_000) throw new ToolError("Ese ingreso quedaría en el futuro. Revisa la fecha y la hora.");
  const bank = banks.find((b) => b.key === input.medio?.toUpperCase() || b.nombre.toLowerCase() === input.medio?.toLowerCase());
  return { at, medio: bank?.nombre ?? input.medio ?? null };
}

const sameMoney = (businessId: string, amount: number, at: Date) => {
  const { from, to } = bogotaDayRange(at);
  return prisma.payment.findMany({ where: { businessId, amount, occurredAt: { gte: from, lt: to } }, take: 3 });
};

const addIncome = tool({
  name: "registrar_ingreso",
  description: "Registra a mano un ingreso que no llegó por el banco ni tiene comprobante, como una venta en efectivo. Queda verificado. Solo hace falta el monto; lo demás, si lo dijo.",
  input: incomeInput,
  write: true,
  preview: async (input, { business }) => {
    const { at, medio } = incomeFacts(input);
    const twins = await sameMoney(business.id, input.monto, at);
    return [
      `Registrar un ingreso de ${formatCop(input.monto)}`,
      `Quién pagó: ${input.quien || "Sin nombre"}`,
      `Medio: ${medio ?? "Sin indicar"}`,
      ...(input.referencia ? [`Referencia: ${input.referencia}`] : []),
      `Fecha: ${formatBogota(at)}`,
      ...twins.map((p) => `Ojo: ese día ya hay uno de ${formatCop(input.monto)} de ${nameOf(p)} (${STATUS_LABEL[statusOf(p)].toLowerCase()})`),
    ];
  },
  run: async (input, { business, user }) => {
    const { at, medio } = incomeFacts(input);
    const payment = await withBusinessLock(business.id, () =>
      prisma.payment.create({
        data: { businessId: business.id, origin: "MANUAL", status: "VERIFIED", verifiedAt: new Date(), amount: input.monto, occurredAt: at, payerName: input.quien || null, bankLabel: medio, reference: input.referencia || null, reportedByName: user.name || null, minutePrecise: Boolean(input.hora) || !input.fecha },
      }),
    );
    return { ok: true, pagos: [toPayment(payment)] };
  },
});

/** Solo lo registrado a mano: nada que tenga comprobante o aviso del banco se borra. */
async function manualIncome(businessId: string, id: string) {
  const p = await prisma.payment.findFirst({ where: { id, businessId }, include: { _count: { select: { notices: true, suspicious: true, originalSuspicious: true } } } });
  if (!p) throw new ToolError("Ese pago no existe.");
  if (p.origin !== "MANUAL" || p.receiptSha256 || p._count.notices || p._count.suspicious || p._count.originalSuspicious) throw new ToolError("Solo se borran ingresos registrados a mano. Los que tienen comprobante o aviso del banco se conservan.");
  return p;
}

const removeIncome = tool({
  name: "borrar_ingreso_manual",
  description: "Borra un ingreso registrado a mano por error. No sirve para pagos con comprobante o aviso del banco.",
  input: z.object({ id: z.string() }),
  write: true,
  preview: async ({ id }, { business }) => {
    const p = await manualIncome(business.id, id);
    return ["Borrar este ingreso. No se puede deshacer", `${formatCop(p.amount.toNumber())} de ${nameOf(p)}, ${formatBogota(p.occurredAt)}`];
  },
  run: async ({ id }, { business }) => {
    const p = await manualIncome(business.id, id);
    await prisma.payment.delete({ where: { id: p.id } });
    return { ok: true, texto: `Se borró el ingreso de ${formatCop(p.amount.toNumber())}.` };
  },
});

const DECISION = { legitimo: "RESOLVED", descartar: "DISMISSED" } as const;
async function openAttempts(businessId: string, list: string[]) {
  const found = await prisma.suspiciousAttempt.findMany({ where: { businessId, id: { in: list } } });
  if (found.length !== list.length) throw new ToolError("Alguno de esos sospechosos no existe. Búscalos otra vez con sospechosos.");
  const open = found.filter((s) => s.status === "OPEN");
  if (!open.length) throw new ToolError("Esos ya estaban revisados.");
  return open;
}

const resolveSuspicious = tool({
  name: "resolver_sospechosos",
  description: "Cierra sospechosos: `legitimo` si el pago era real, `descartar` si no. No verifica el pago: eso lo hace aprobar_pagos.",
  input: z.object({ ids, decision: z.enum(["legitimo", "descartar"]), nota: z.string().trim().max(300).optional() }),
  write: true,
  preview: async (input, { business }) => {
    const open = await openAttempts(business.id, input.ids);
    const to = input.decision === "legitimo" ? "Legítimo" : "Descartado";
    return [`Marcar ${open.length === 1 ? "este sospechoso" : `estos ${open.length} sospechosos`} como ${to.toLowerCase()}`, ...open.map((s) => `${s.amount ? formatCop(s.amount.toNumber()) : "Sin monto"} de ${nameOf(s)}: Sin revisar → ${to}`)];
  },
  run: async (input, { business }) => {
    const open = await openAttempts(business.id, input.ids);
    const where = { businessId: business.id, id: { in: open.map((s) => s.id) } };
    await prisma.suspiciousAttempt.updateMany({ where, data: { status: DECISION[input.decision], resolvedAt: new Date(), resolutionNote: input.nota || null } });
    return { ok: true, intentos: (await prisma.suspiciousAttempt.findMany({ where, include: withPayments })).map(toSuspicious) };
  },
});

const phoneOf = (raw: string) => {
  const phone = normalizePhone(raw);
  if (!phone) throw new ToolError("Ese celular no se ve bien. Pide el número completo.");
  return phone;
};

const addMember = tool({
  name: "agregar_cajero",
  description: "Autoriza un número de WhatsApp para mandarle comprobantes al bot.",
  input: z.object({ nombre: z.string().trim().min(2).max(60), celular: z.string().max(25) }),
  write: true,
  preview: async (input) => {
    const phone = phoneOf(input.celular);
    if (await prisma.member.findUnique({ where: { phone }, select: { id: true } })) throw new ToolError("Ese número ya está registrado.");
    return [`Agregar a ${input.nombre} como cajero`, `WhatsApp: +${phone}`];
  },
  run: async (input, { business }) => {
    const m = await prisma.member.create({ data: { businessId: business.id, name: input.nombre, phone: phoneOf(input.celular) } });
    return { ok: true, texto: `${m.name} ya puede mandarle comprobantes al bot.` };
  },
});

async function memberOf(businessId: string, id: string) {
  const m = await prisma.member.findFirst({ where: { id, businessId } });
  if (!m) throw new ToolError("Ese cajero no existe. Búscalo con mi_negocio.");
  return m;
}

const editMember = tool({
  name: "cambiar_cajero",
  description: "Cambia el nombre de un cajero o activa y desactiva su acceso al bot.",
  input: z.object({ id: z.string(), nombre: z.string().trim().min(2).max(60).optional(), activo: z.boolean().optional() }),
  write: true,
  preview: async (input, { business }) => {
    const m = await memberOf(business.id, input.id);
    const lines = [
      ...(input.nombre && input.nombre !== m.name ? [`Nombre: ${m.name} → ${input.nombre}`] : []),
      ...(input.activo !== undefined && input.activo !== m.active ? [`Acceso al bot: ${m.active ? "Activo" : "Apagado"} → ${input.activo ? "Activo" : "Apagado"}`] : []),
    ];
    if (!lines.length) throw new ToolError("Ya estaba así.");
    return [`Cambiar a ${m.name}`, ...lines];
  },
  run: async (input, { business }) => {
    const { id } = await memberOf(business.id, input.id);
    const m = await prisma.member.update({ where: { id }, data: { name: input.nombre, active: input.activo } });
    return { ok: true, texto: `${m.name} quedó con el acceso ${m.active ? "activo" : "apagado"}.` };
  },
});

const addAccount = tool({
  name: "agregar_cuenta",
  description: "Agrega una cuenta donde el negocio recibe pagos, para detectar comprobantes de transferencias a otra cuenta.",
  input: z.object({ banco: z.enum(banks.filter((b) => b.activo).map((b) => b.key) as [string, ...string[]]), ultimos4: z.string().regex(/^\d{4}$/).optional(), etiqueta: z.string().trim().max(40).optional() }),
  write: true,
  preview: async (input) => [`Agregar una cuenta de ${bankByKey(input.banco)!.nombre}`, `Últimos 4 dígitos: ${input.ultimos4 ?? "Sin indicar"}`, ...(input.etiqueta ? [`Nombre: ${input.etiqueta}`] : [])],
  run: async (input, { business }) => {
    await prisma.receivingAccount.create({ data: { businessId: business.id, bankKey: input.banco, last4: input.ultimos4, label: input.etiqueta } });
    return { ok: true, texto: `Quedó agregada la cuenta de ${bankByKey(input.banco)!.nombre}.` };
  },
});

async function accountOf(businessId: string, id: string) {
  const a = await prisma.receivingAccount.findFirst({ where: { id, businessId } });
  if (!a) throw new ToolError("Esa cuenta no existe. Búscala con mi_negocio.");
  return { ...a, name: `${bankByKey(a.bankKey)?.nombre ?? a.bankKey}${a.last4 ? ` terminada en ${a.last4}` : ""}` };
}

const removeAccount = tool({
  name: "quitar_cuenta",
  description: "Quita una cuenta donde recibía el negocio.",
  input: z.object({ id: z.string() }),
  write: true,
  preview: async ({ id }, { business }) => [`Quitar la cuenta de ${(await accountOf(business.id, id)).name}`],
  run: async ({ id }, { business }) => {
    const a = await accountOf(business.id, id);
    await prisma.receivingAccount.delete({ where: { id: a.id } });
    return { ok: true, texto: `Se quitó la cuenta de ${a.name}.` };
  },
});

const editBusiness = tool({
  name: "cambiar_negocio",
  description: "Cambia el nombre del negocio o el titular de la cuenta.",
  input: z.object({ nombre: z.string().trim().min(2).max(60).optional(), titular: z.string().trim().min(2).max(80).optional() }),
  write: true,
  preview: async (input, { business }) => {
    const lines = [...(input.nombre ? [`Nombre: ${business.name} → ${input.nombre}`] : []), ...(input.titular ? [`Titular: ${business.holderName ?? "Sin indicar"} → ${input.titular}`] : [])];
    if (!lines.length) throw new ToolError("Falta el nombre o el titular nuevo.");
    return ["Cambiar los datos del negocio", ...lines];
  },
  run: async (input, { business }) => {
    const b = await prisma.business.update({ where: { id: business.id }, data: { name: input.nombre, holderName: input.titular } });
    return { ok: true, texto: `Listo: ${b.name}${b.holderName ? `, a nombre de ${b.holderName}` : ""}.` };
  },
});

export const writeTools = [approve, addIncome, removeIncome, resolveSuspicious, addMember, editMember, addAccount, removeAccount, editBusiness];
