import type { Payment, Prisma } from "@prisma/client";
import { z } from "zod";
import { bankByKey, banks } from "../banks/catalog.js";
import { prisma } from "../db.js";
import { isGmailConnected } from "../gmail/client.js";
import { syncGmail } from "../gmail/sync.js";
import { formatCop } from "../lib/money.js";
import { bogotaDay, bogotaHour, formatBogota } from "../lib/time.js";
import { bankLabels, RECEIVED, searchPayments, type Status, STATUSES, statusOf, WHERE_STATUS } from "../payments/filters.js";
import { addMoney } from "../routes/query.js";
import { toPayment, toSuspicious, withPayments } from "../routes/serialize.js";
import { tool, ToolError } from "./define.js";
import { addDays, dayName, type Period, periodInput, resolvePeriod, weekday } from "./period.js";

const ESTADOS = { entro: RECEIVED, verificado: ["VERIFIED"], sin_comprobante: ["UNCONFIRMED"], esperando_banco: ["PENDING"], no_encontrado: ["NOT_FOUND"], no_ha_entrado: ["PENDING", "NOT_FOUND"], todos: STATUSES } as const satisfies Record<string, readonly Status[]>;
export const STATUS_LABEL: Record<Status, string> = { VERIFIED: "Verificado", UNCONFIRMED: "Sin comprobante", PENDING: "Esperando al banco", NOT_FOUND: "No encontrado" };
const KIND_LABEL = { DUPLICATE: "Duplicado", NOT_FOUND: "No encontrado", TAMPERED: "Alterado", WRONG_DESTINATION: "Otra cuenta" } as const;

const estado = z
  .enum(Object.keys(ESTADOS) as [keyof typeof ESTADOS, ...(keyof typeof ESTADOS)[]])
  .describe("entro = plata que sí entró (verificado + sin comprobante). no_ha_entrado = esperando al banco + no encontrado.");
const banco = z.array(z.enum(banks.map((b) => b.key) as [string, ...string[]])).describe("Claves de bancos. Vacío o sin él = todos.");
const filterInput = {
  ...periodInput,
  estado: estado.optional(),
  bancos: banco.optional(),
  texto: z.string().trim().max(80).optional().describe("Nombre de quien paga, referencia o monto exacto."),
  monto_min: z.number().min(0).optional(),
  monto_max: z.number().min(0).optional(),
};
type Filters = z.infer<z.ZodObject<typeof filterInput>>;

const MAX_ROWS = 20_000;

function whereOf(businessId: string, input: Partial<Filters>, range: Period["range"]): Prisma.PaymentWhereInput {
  return {
    businessId,
    occurredAt: range,
    amount: { gte: input.monto_min, lte: input.monto_max },
    bankLabel: input.bancos?.length ? { in: input.bancos.flatMap(bankLabels) } : undefined,
    AND: [input.estado && input.estado !== "todos" ? { OR: ESTADOS[input.estado].map((s) => WHERE_STATUS[s]) } : {}, input.texto ? searchPayments(input.texto) : {}],
  };
}

type Row = Pick<Payment, "status" | "origin" | "occurredAt" | "payerName" | "bankLabel" | "reportedByName"> & { amount: number };
const ROW = { status: true, origin: true, occurredAt: true, payerName: true, bankLabel: true, reportedByName: true, amount: true } as const;

const rowsOf = async (where: Prisma.PaymentWhereInput): Promise<Row[]> =>
  (await prisma.payment.findMany({ where, select: ROW, orderBy: { occurredAt: "asc" }, take: MAX_ROWS })).map((r) => ({ ...r, amount: r.amount.toNumber() }));

const isIn = (r: Pick<Row, "status" | "origin">) => (RECEIVED as readonly Status[]).includes(statusOf(r));
const sum = (rows: { amount: number }[]) => addMoney(rows.map((r) => r.amount));
/** Cambio en %, redondeado. `null` si antes no había nada con qué comparar. */
const change = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 1000) / 10 : null);

/** De un grupo de pagos, la plata que de verdad entró. */
const received = (rows: Row[]) => sum(rows.filter(isIn));
async function receivedIn(where: Prisma.PaymentWhereInput): Promise<number> {
  const { _sum } = await prisma.payment.aggregate({ where: { AND: [where, { OR: RECEIVED.map((s) => WHERE_STATUS[s]) }] }, _sum: { amount: true } });
  return _sum.amount?.toNumber() ?? 0;
}

const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "a. m." : "p. m."}`;

const GROUPS = {
  hora: (r: Row) => hourLabel(bogotaHour(r.occurredAt)),
  dia: (r: Row) => bogotaDay(r.occurredAt),
  dia_de_la_semana: (r: Row) => weekday(bogotaDay(r.occurredAt)),
  mes: (r: Row) => bogotaDay(r.occurredAt).slice(0, 7),
  banco: (r: Row) => r.bankLabel ?? "Sin banco",
  cliente: (r: Row) => r.payerName ?? "Sin nombre",
  cajero: (r: Row) => r.reportedByName ?? "Sin cajero",
  estado: (r: Row) => STATUS_LABEL[statusOf(r)],
} as const;
type Group = keyof typeof GROUPS;
const groupInput = z.enum(Object.keys(GROUPS) as [Group, ...Group[]]);
const GROUP_TITLE: Record<Group, string> = { hora: "Hora", dia: "Día", dia_de_la_semana: "Día de la semana", mes: "Mes", banco: "Banco", cliente: "Quién paga", cajero: "Quién lo mandó", estado: "Estado" };
const WEEK = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

/** Suma por grupo. Las series de tiempo salen completas, también los días en cero. */
function groupBy(rows: Row[], group: Group, period: Period) {
  const map = new Map<string, { plata: number; pagos: number }>();
  const add = (key: string, r?: Row) => {
    const b = map.get(key) ?? { plata: 0, pagos: 0 };
    if (r) {
      b.plata = addMoney([b.plata, r.amount]);
      b.pagos += 1;
    }
    map.set(key, b);
  };
  if (group === "dia") {
    const from = period.desde ?? (rows[0] ? bogotaDay(rows[0].occurredAt) : null);
    const to = period.hasta ?? bogotaDay();
    if (from) for (let d = from, i = 0; d <= to && i < 400; d = addDays(d, 1), i++) add(d);
  }
  if (group === "dia_de_la_semana") for (const d of WEEK) add(d);
  if (group === "hora" && rows.length) {
    const hours = rows.map((r) => bogotaHour(r.occurredAt));
    for (let h = Math.min(...hours); h <= Math.max(...hours); h++) add(hourLabel(h));
  }
  for (const r of rows) add(GROUPS[group](r), r);
  const list = [...map].map(([nombre, v]) => ({ nombre, ...v }));
  return group === "dia" || group === "dia_de_la_semana" || group === "hora" || group === "mes" ? list : list.sort((a, b) => b.plata - a.plata);
}

const top = <T extends { plata: number; pagos: number }>(list: T[]) => list.reduce<T | null>((best, x) => (x.pagos && (!best || x.plata > best.plata) ? x : best), null);
const pickDay = (d: { nombre: string; plata: number; pagos: number } | null) => d && { ...d, nombre: dayName(d.nombre) };

const summary = tool({
  name: "resumen",
  description: "Cómo va el negocio en un período: cuánta plata entró, cuántos pagos, ticket promedio, lo que no ha entrado, sospechosos, y la comparación con el período anterior con sus causas (pagos, ticket, bancos, pagos grandes). Úsala para «cuánto vendí», «cómo voy», «por qué tanto», «cuántos no entraron».",
  input: z.object(periodInput),
  run: async (input, { business }) => {
    const period = resolvePeriod(input);
    const [rows, before, suspicious] = await Promise.all([
      rowsOf({ businessId: business.id, occurredAt: period.range }),
      period.previous ? rowsOf({ businessId: business.id, occurredAt: period.previous.range }) : [],
      prisma.suspiciousAttempt.groupBy({ by: ["kind", "status"], where: { businessId: business.id, attemptedAt: period.range }, _count: true, _sum: { amount: true } }),
    ]);
    const inRows = rows.filter(isIn);
    const inBefore = before.filter(isIn);
    const plata = sum(inRows);
    const antes = sum(inBefore);
    const ticket = inRows.length ? Math.round(plata / inRows.length) : 0;
    const ticketAntes = inBefore.length ? Math.round(antes / inBefore.length) : 0;
    const bancos = groupBy(inRows, "banco", period);
    const bancosAntes = new Map(groupBy(inBefore, "banco", period).map((b) => [b.nombre, b.plata]));
    const porEstado = Object.fromEntries(
      STATUSES.map((s) => {
        const of = rows.filter((r) => statusOf(r) === s);
        return [s, { pagos: of.length, plata: sum(of) }];
      }),
    );
    const open = suspicious.filter((s) => s.status === "OPEN");
    return {
      periodo: period.label,
      desde: period.desde,
      hasta: period.hasta,
      entro: { plata, pagos: inRows.length, ticketPromedio: ticket },
      porEstado,
      sospechosos: {
        sinRevisar: open.reduce((n, s) => n + s._count, 0),
        total: suspicious.reduce((n, s) => n + s._count, 0),
        plataSinRevisar: addMoney(open.map((s) => s._sum.amount?.toNumber() ?? 0)),
      },
      comparacion: period.previous && {
        contra: period.previous.label,
        plata: antes,
        pagos: inBefore.length,
        ticketPromedio: ticketAntes,
        cambioPlata: change(plata, antes),
        cambioPagos: change(inRows.length, inBefore.length),
        cambioTicket: change(ticket, ticketAntes),
        diferencia: addMoney([plata, -antes]),
      },
      porBanco: bancos.slice(0, 6).map((b) => ({ ...b, antes: bancosAntes.get(b.nombre) ?? 0 })),
      mejorDia: period.desde !== period.hasta ? pickDay(top(groupBy(inRows, "dia", period))) : null,
      mejorHora: top(groupBy(inRows, "hora", period)),
      masGrandes: [...inRows].sort((a, b) => b.amount - a.amount).slice(0, 3).map((r) => ({ monto: r.amount, quien: r.payerName, banco: r.bankLabel, cuando: formatBogota(r.occurredAt) })),
    };
  },
});

const chart = tool({
  name: "grafica",
  description: "Pinta una gráfica en el chat con los pagos agrupados. Úsala cuando pidan una gráfica o cuando una tendencia o un reparto se entienda mejor viéndolo. Por defecto cuenta solo la plata que entró.",
  input: z.object({
    ...filterInput,
    agrupar: groupInput.describe("hora para un solo día; dia para semanas o meses; mes para varios meses; banco, cliente, cajero o estado para repartos."),
    medida: z.enum(["plata", "pagos"]).default("plata"),
    titulo: z.string().trim().max(60).describe("Título corto en español: «Plata por día»."),
  }),
  run: async (input, { business }) => {
    const period = resolvePeriod(input);
    const rows = await rowsOf(whereOf(business.id, { estado: input.agrupar === "estado" ? "todos" : "entro", ...input }, period.range));
    let data = groupBy(rows, input.agrupar, period);
    const time = ["hora", "dia", "dia_de_la_semana", "mes"].includes(input.agrupar);
    if (!time && input.medida === "pagos") data.sort((a, b) => b.pagos - a.pagos);
    if (!time && data.length > 8) {
      const rest = data.slice(7);
      data = [...data.slice(0, 7), { nombre: `Otros ${rest.length}`, plata: addMoney(rest.map((r) => r.plata)), pagos: rest.reduce((n, r) => n + r.pagos, 0) }];
    }
    const mejor = data.reduce<(typeof data)[number] | null>((best, x) => (x[input.medida] > (best?.[input.medida] ?? 0) ? x : best), null);
    return { titulo: input.titulo, periodo: period.label, agrupar: input.agrupar, medida: input.medida, tiempo: time, total: { plata: sum(rows), pagos: rows.length, entro: received(rows) }, mejor: input.agrupar === "dia" ? pickDay(mejor) : mejor, data };
  },
});

const ORDER: Record<"recientes" | "antiguos" | "mayores" | "menores", Prisma.PaymentOrderByWithRelationInput[]> = {
  recientes: [{ occurredAt: "desc" }],
  antiguos: [{ occurredAt: "asc" }],
  mayores: [{ amount: "desc" }],
  menores: [{ amount: "asc" }],
};

const findPayments = tool({
  name: "buscar_pagos",
  description: "Busca pagos y los muestra como tarjetas que se pueden abrir. Devuelve los ids que piden las demás herramientas: úsala antes de aprobar. `total` y `plata` cuentan todo el filtro, no solo lo que se ve.",
  input: z.object({ ...filterInput, orden: z.enum(["recientes", "antiguos", "mayores", "menores"]).default("recientes"), limite: z.number().int().min(1).max(30).default(8) }),
  run: async (input, { business }) => {
    const period = resolvePeriod(input);
    const where = whereOf(business.id, input, period.range);
    const [data, all, entro] = await Promise.all([
      prisma.payment.findMany({ where, orderBy: [...ORDER[input.orden], { id: "desc" }], take: input.limite }),
      prisma.payment.aggregate({ where, _count: true, _sum: { amount: true } }),
      receivedIn(where),
    ]);
    return { periodo: period.label, desde: period.desde, hasta: period.hasta, estado: input.estado ?? "todos", total: all._count, plata: all._sum.amount?.toNumber() ?? 0, entro, pagos: data.map(toPayment) };
  },
  forModel: (out) => ({
    ...out,
    pagos: (out.pagos as ReturnType<typeof toPayment>[]).map((p) => ({ id: p.id, monto: p.amount, estado: STATUS_LABEL[statusOf(p)], quien: p.payerName, banco: p.bankLabel, referencia: p.reference, cuando: formatBogota(new Date(p.occurredAt)), loMando: p.reportedByName })),
  }),
});

const paymentDetail = tool({
  name: "ver_pago",
  description: "Todo lo de un pago: estado, aviso del banco, quién mandó el comprobante e intentos sospechosos. Para explicar por qué un pago está como está.",
  input: z.object({ id: z.string() }),
  run: async ({ id }, { business }) => {
    const p = await prisma.payment.findFirst({
      where: { id, businessId: business.id },
      include: { notices: { orderBy: { receivedAt: "asc" } }, suspicious: true, originalSuspicious: true },
    });
    if (!p) throw new ToolError("Ese pago no existe.");
    const nearby = p.status === "VERIFIED" ? [] : await prisma.payment.findMany({ where: { businessId: business.id, amount: p.amount, id: { not: p.id }, occurredAt: { gte: new Date(p.occurredAt.getTime() - 2 * 86_400_000), lte: new Date(p.occurredAt.getTime() + 2 * 86_400_000) } }, take: 5 });
    return {
      pago: toPayment(p),
      estado: STATUS_LABEL[statusOf(p)],
      cuando: formatBogota(p.occurredAt),
      avisosDelBanco: p.notices.map((n) => ({ canal: n.channel, banco: bankByKey(n.bankKey)?.nombre ?? null, llego: formatBogota(n.receivedAt), monto: n.amount?.toNumber() ?? null })),
      sospechas: [...p.suspicious, ...p.originalSuspicious].map((s) => ({ tipo: KIND_LABEL[s.kind], abierto: s.status === "OPEN", motivo: s.reason, cuando: formatBogota(s.attemptedAt) })),
      mismoMonto: nearby.map((n) => ({ id: n.id, estado: STATUS_LABEL[statusOf(n)], quien: n.payerName, cuando: formatBogota(n.occurredAt) })),
    };
  },
});

const SHEET_MAX = 500;
const sheet = tool({
  name: "hoja",
  description: "Arma una hoja de cálculo que se ve en el chat y se descarga en Excel. Úsala cuando pidan una tabla, una hoja, un Excel, un reporte o un listado largo. Con `agrupar` resume; sin él, va pago por pago.",
  input: z.object({ ...filterInput, agrupar: groupInput.optional(), titulo: z.string().trim().max(60).describe("Título corto en español.") }),
  run: async (input, { business }) => {
    const period = resolvePeriod(input);
    const where = whereOf(business.id, { estado: input.agrupar && input.agrupar !== "estado" ? "entro" : "todos", ...input }, period.range);
    const base = { titulo: input.titulo, periodo: period.label };
    if (input.agrupar) {
      const rows = await rowsOf(where);
      const total = sum(rows);
      const groups = groupBy(rows, input.agrupar, period);
      return {
        ...base,
        columnas: [
          { titulo: GROUP_TITLE[input.agrupar], tipo: input.agrupar === "dia" ? "dia" : "texto" },
          { titulo: "Pagos", tipo: "numero" },
          { titulo: "Plata", tipo: "plata" },
          { titulo: "Promedio", tipo: "plata" },
          { titulo: "Parte", tipo: "porcentaje" },
        ],
        filas: groups.slice(0, SHEET_MAX).map((g) => [g.nombre, g.pagos, g.plata, g.pagos ? Math.round(g.plata / g.pagos) : 0, total ? Math.round((g.plata / total) * 1000) / 10 : 0]),
        total: { pagos: rows.length, plata: total, entro: received(rows) },
        cortada: groups.length > SHEET_MAX,
      };
    }
    const [data, all, entro] = await Promise.all([
      prisma.payment.findMany({ where, orderBy: { occurredAt: "desc" }, take: SHEET_MAX }),
      prisma.payment.aggregate({ where, _count: true, _sum: { amount: true } }),
      receivedIn(where),
    ]);
    return {
      ...base,
      columnas: [
        { titulo: "Fecha", tipo: "fecha" },
        { titulo: "Quién paga", tipo: "texto" },
        { titulo: "Monto", tipo: "plata" },
        { titulo: "Estado", tipo: "texto" },
        { titulo: "Banco", tipo: "texto" },
        { titulo: "Referencia", tipo: "texto" },
        { titulo: "Lo mandó", tipo: "texto" },
      ],
      filas: data.map((p) => [p.occurredAt, p.payerName, p.amount.toNumber(), STATUS_LABEL[statusOf(p)], p.bankLabel, p.reference, p.reportedByName]),
      total: { pagos: all._count, plata: all._sum.amount?.toNumber() ?? 0, entro },
      cortada: all._count > SHEET_MAX,
    };
  },
  forModel: (out) => ({ ...out, filas: (out.filas as unknown[]).slice(0, 12), filasEnLaHoja: (out.filas as unknown[]).length }),
});

const suspicious = tool({
  name: "sospechosos",
  description: "Comprobantes sospechosos: duplicados, a otra cuenta, no encontrados. Devuelve los ids para resolverlos.",
  input: z.object({ ...periodInput, solo: z.enum(["sin_revisar", "revisados", "todos"]).default("sin_revisar"), limite: z.number().int().min(1).max(30).default(8) }),
  run: async (input, { business }) => {
    const period = resolvePeriod(input);
    const where: Prisma.SuspiciousAttemptWhereInput = { businessId: business.id, attemptedAt: period.range, status: input.solo === "sin_revisar" ? "OPEN" : input.solo === "revisados" ? { not: "OPEN" } : undefined };
    const [data, groups] = await Promise.all([
      prisma.suspiciousAttempt.findMany({ where, include: withPayments, orderBy: { attemptedAt: "desc" }, take: input.limite }),
      prisma.suspiciousAttempt.groupBy({ by: ["kind"], where, _count: true, _sum: { amount: true } }),
    ]);
    return {
      periodo: period.label,
      solo: input.solo,
      total: groups.reduce((n, g) => n + g._count, 0),
      plata: addMoney(groups.map((g) => g._sum.amount?.toNumber() ?? 0)),
      porTipo: groups.map((g) => ({ tipo: KIND_LABEL[g.kind], cuantos: g._count })),
      intentos: data.map(toSuspicious),
    };
  },
  forModel: (out) => ({
    ...out,
    intentos: (out.intentos as ReturnType<typeof toSuspicious>[]).map((s) => ({ id: s.id, tipo: KIND_LABEL[s.kind], estado: s.status, monto: s.amount, quien: s.payerName, banco: s.bankLabel, loMando: s.reportedByName, cuando: formatBogota(new Date(s.attemptedAt)), motivo: s.reason })),
  }),
});

const notices = tool({
  name: "avisos_del_banco",
  description: "Lo que mandó el banco por correo, SMS o notificación. Para saber si un aviso llegó, o por qué un pago sigue esperando.",
  input: z.object({ ...periodInput, tipo: z.enum(["ingresos", "descartados", "todos"]).default("ingresos"), limite: z.number().int().min(1).max(20).default(8) }),
  run: async (input, { business }) => {
    const period = resolvePeriod(input);
    const where: Prisma.BankNoticeWhereInput = { businessId: business.id, receivedAt: period.range, ...(input.tipo === "ingresos" ? { isIncome: true } : input.tipo === "descartados" ? { status: "IGNORED" } : {}) };
    const [data, all] = await Promise.all([prisma.bankNotice.findMany({ where, orderBy: { receivedAt: "desc" }, take: input.limite }), prisma.bankNotice.aggregate({ where, _count: true, _sum: { amount: true } })]);
    return {
      periodo: period.label,
      total: all._count,
      plata: all._sum.amount?.toNumber() ?? 0,
      avisos: data.map((n) => ({ id: n.id, banco: bankByKey(n.bankKey)?.nombre ?? null, canal: n.channel, monto: n.amount?.toNumber() ?? null, quien: n.payerName, llego: n.receivedAt, conComprobante: n.status === "MATCHED", pagoId: n.paymentId })),
    };
  },
});

const myBusiness = tool({
  name: "mi_negocio",
  description: "Nombre y titular del negocio, cuentas donde recibe, cajeros autorizados en WhatsApp, y si el Gmail y los celulares están conectados. Devuelve los ids de cuentas y cajeros.",
  input: z.object({}),
  run: async (_input, { business, user }) => {
    const [accounts, members, devices, gmail] = await Promise.all([
      prisma.receivingAccount.findMany({ where: { businessId: business.id }, orderBy: { createdAt: "asc" } }),
      prisma.member.findMany({ where: { businessId: business.id }, orderBy: { createdAt: "asc" } }),
      prisma.device.findMany({ where: { businessId: business.id, revokedAt: null }, orderBy: { createdAt: "asc" } }),
      isGmailConnected(business.ownerId),
    ]);
    return {
      negocio: business.name,
      titular: business.holderName,
      dueno: user.name,
      gmail: { conectado: gmail, correo: gmail ? business.gmailEmail : null, ultimaRevision: business.gmailLastSyncAt && formatBogota(business.gmailLastSyncAt) },
      celulares: devices.map((d) => ({ nombre: d.name, ultimoAviso: d.lastEventAt && formatBogota(d.lastEventAt) })),
      cuentas: accounts.map((a) => ({ id: a.id, banco: bankByKey(a.bankKey)?.nombre ?? a.bankKey, bancoClave: a.bankKey, ultimos4: a.last4, etiqueta: a.label })),
      cajeros: members.map((m) => ({ id: m.id, nombre: m.name, celular: m.phone, esDueno: m.role === "OWNER", activo: m.active })),
    };
  },
});

const checkMail = tool({
  name: "revisar_correo",
  description: "Busca ahora mismo avisos nuevos del banco en el Gmail conectado y cuenta qué llegó. Para «revisa si ya entró».",
  input: z.object({}),
  run: async (_input, { business }) => {
    if (!(await isGmailConnected(business.ownerId))) throw new ToolError("No hay un Gmail conectado. Se conecta en Ajustes.");
    const since = new Date();
    try {
      await syncGmail(business.id);
    } catch {
      throw new ToolError("Gmail no respondió. Intenta otra vez en un momento.");
    }
    const found = await prisma.bankNotice.findMany({ where: { businessId: business.id, isIncome: true, createdAt: { gte: since } }, include: { payment: true } });
    return { nuevos: found.length, pagos: found.flatMap((n) => (n.payment ? [toPayment(n.payment)] : [])), texto: found.length ? found.map((n) => `${formatCop(n.amount?.toNumber() ?? 0)} de ${n.payerName ?? "alguien"}`).join(", ") : "No hay avisos nuevos en el correo." };
  },
});

export const readTools = [summary, chart, findPayments, paymentDetail, sheet, suspicious, notices, myBusiness, checkMail];
