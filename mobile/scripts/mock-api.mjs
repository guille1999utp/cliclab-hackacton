import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT ?? 4100);
const VALID_CODE = "000000";
const RATE_LIMIT_CODE = "999999";
const TOKEN = "dv_mock_token_000000";
const WEB_URL = process.env.MOCK_WEB_URL ?? "http://localhost:5173";
const BUSINESS = { name: "Negocio de prueba" };
const EXTRA_PACKAGES = (process.env.MOCK_EXTRA_PACKAGES ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter((value) => value.length > 0);

/** El catálogo completo es privado y no está en el repositorio: pídeselo a Kevin y déjalo en privado/. */
const catalog = JSON.parse(readFileSync(process.env.BANCOS_JSON ?? new URL("../../privado/bancos.json", import.meta.url), "utf8"));

const unique = (values) => {
  const seen = new Set();
  return values
    .map((value) => value.trim())
    .filter((value) => {
      const key = value.toLowerCase();
      if (!value || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

const capture = {
  smsSenders: unique(catalog.bancos.flatMap((bank) => bank.smsSenders)),
  smsKeywords: unique(catalog.bancos.flatMap((bank) => bank.smsKeywords)),
  packages: unique([...catalog.bancos.flatMap((bank) => bank.appsAndroid), ...EXTRA_PACKAGES]),
  bankNames: unique(catalog.bancos.map((bank) => bank.nombre)),
};

/** Same keys and order as the active banks in the Bank table. */
const ACTIVE_KEYS = ["BANCOLOMBIA", "NEQUI", "DAVIPLATA", "DAVIVIENDA", "WOMPI", "NU", "LULO_BANK", "RAPPI", "BANCO_OCCIDENTE", "BANCO_CAJA_SOCIAL", "BANCO_FALABELLA"];
const ACTIVE_BANKS = ACTIVE_KEYS.map((key) => catalog.bancos.find((bank) => bank.key === key)).filter(Boolean);

const defaultAccounts = () => [
  { id: "acc_1", bankKey: "BANCOLOMBIA", last4: "3679", label: null, createdAt: new Date().toISOString() },
  { id: "acc_2", bankKey: "NEQUI", last4: null, label: null, createdAt: new Date().toISOString() },
  { id: "acc_3", bankKey: "DAVIPLATA", last4: null, label: null, createdAt: new Date().toISOString() },
];

const defaultDevice = () => ({ id: randomUUID(), name: "Android", model: null, pairedAt: new Date().toISOString() });

const state = {
  paired: true,
  device: defaultDevice(),
  ingestStatus: 200,
  received: [],
  lastNotice: null,
};

const send = (res, status, body) => {
  if (body === undefined) {
    res.writeHead(status);
    res.end();
    return;
  }
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
};

const error = (res, status, code, message) => send(res, status, { error: { code, message } });

const readJson = (req) =>
  new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(null);
      }
    });
  });

const isAuthorized = (req) => state.paired && req.headers.authorization === `Bearer ${TOKEN}`;

const parseAmount = (text) => {
  const match = /\$\s?([\d.]+(?:,\d{1,2})?)/.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(value) ? value : null;
};

const findBank = (body) =>
  catalog.bancos.find(
    (bank) =>
      (body.app && bank.appsAndroid.includes(body.app)) ||
      bank.smsSenders.includes(body.sender) ||
      bank.smsKeywords.some((keyword) => body.text.toLowerCase().includes(keyword.toLowerCase())),
  );

const isValidIngest = (body) =>
  body !== null &&
  typeof body === "object" &&
  ["sms", "push", "test"].includes(body.source) &&
  typeof body.sender === "string" &&
  typeof body.text === "string" &&
  (body.app === undefined || typeof body.app === "string") &&
  (body.receivedAt === undefined || (typeof body.receivedAt === "string" && !Number.isNaN(Date.parse(body.receivedAt))));


const HOUR = 60 * 60 * 1000;
const BOGOTA_MS = 5 * HOUR;
const bogotaDay = (date) => new Date(date.getTime() - BOGOTA_MS).toISOString().slice(0, 10);
const dayStart = (day) => new Date(`${day}T05:00:00.000Z`);

const SEED = [
  ["VERIFIED", "BANK", 125930, 0.5, "Tienda Olymar", "Bancolombia", "M0831", ["EMAIL", "SMS"]],
  ["PENDING", "BANK", 32000, 1.2, "Christian David Álvarez", "Nequi", null, ["PUSH"]],
  ["VERIFIED", "WHATSAPP", 69930, 2, null, "Daviplata", "D77120", ["PUSH"]],
  ["PENDING", "WHATSAPP", 18500, 2.6, "Laura Gómez", "Nequi", "N2219", []],
  ["NOT_FOUND", "WHATSAPP", 250000, 3.4, "Pedro Ruiz", "Bancolombia", "B99812", []],
  ["VERIFIED", "BANK", 99900, 26, "Olímpica Salud", "Bancolombia", "B11902", ["EMAIL"]],
  ["PENDING", "BANK", 45000, 30, null, "Davivienda", null, ["SMS"]],
  ["VERIFIED", "WHATSAPP", 1250000, 50, "María Fernanda Gómez", "Bancolombia", "B55120", ["EMAIL", "PUSH"]],
  ["VERIFIED", "BANK", 15000, 75, "Eds El Vencedor", "Nequi", "N7781", ["PUSH"]],
  ["NOT_FOUND", "WHATSAPP", 80000, 100, null, "Nequi", "N0001", []],
  ["VERIFIED", "BANK", 230000, 160, "Juan Felipe Vargas", "BBVA", "V3321", ["EMAIL"]],
  ["PENDING", "WHATSAPP", 60000, 200, "Ana María Rojas", "Daviplata", "D1200", []],
  ["VERIFIED", "BANK", 42000, 300, "Supermercado La 14", "Bancolombia", "B4410", ["SMS"]],
  ["VERIFIED", "BANK", 7000, 420, null, "Nequi", "N9911", ["PUSH"]],
  ["PENDING", "BANK", 310000, 500, "Carlos Pérez", "Bancolombia", null, ["EMAIL"]],
  ["VERIFIED", "WHATSAPP", 54000, 650, "Panadería San Jorge", "Davivienda", "DV221", ["SMS", "EMAIL"]],
  ["VERIFIED", "BANK", 95000, 900, "Lucía Martínez", "Nequi", "N3001", ["PUSH"]],
  ["NOT_FOUND", "WHATSAPP", 120000, 1200, "Andrés Torres", "Bancolombia", "B0007", []],
];

const makePayments = () => {
  const now = Date.now();
  return SEED.map(([status, origin, amount, hoursAgo, payerName, bankLabel, reference, channels], index) => {
    const occurredAt = new Date(now - hoursAgo * HOUR).toISOString();
    return {
      id: `pay_${String(index + 1).padStart(3, "0")}`,
      status,
      origin,
      amount,
      occurredAt,
      payerName,
      reference,
      bankLabel,
      accountLabel: bankLabel === "Nequi" || bankLabel === "Daviplata" ? bankLabel : "Ahorros",
      destinationLast4: index % 2 === 0 ? "3679" : "1234",
      reportedByPhone: null,
      reportedByName: null,
      verifiedAt: status === "VERIFIED" ? occurredAt : null,
      createdAt: occurredAt,
      receiptUrl: null,
      notices: channels.map((channel, n) => ({
        id: `ntc_${index + 1}_${n}`,
        channel,
        bankKey: null,
        bankLabel,
        isIncome: true,
        kind: "INCOME",
        amount,
        occurredAt,
        receivedAt: new Date(Date.parse(occurredAt) + (n + 1) * 20_000).toISOString(),
        payerName,
        reference,
        status: "MATCHED",
        paymentId: `pay_${String(index + 1).padStart(3, "0")}`,
        paymentStatus: status,
      })),
    };
  });
};

const panel = { payments: makePayments(), accounts: defaultAccounts(), receipts: 0, open: true, forcedOutcome: null, uploads: [] };

const RECEIPT_LIMIT = Number(process.env.MOCK_RECEIPT_LIMIT ?? 10 * 1024 * 1024);
const OUTCOMES = ["VERIFIED", "PENDING", "ATTACHED", "DUPLICATE", "DUPLICATE_MAYBE", "WRONG_DESTINATION", "REJECTED"];

const sniff = (bytes) => {
  if (bytes.length < 12) return "unknown";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes[0] === 0x89 && bytes.toString("ascii", 1, 4) === "PNG") return "png";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (bytes.toString("ascii", 0, 4) === "GIF8") return "gif";
  if (bytes.toString("ascii", 4, 8) === "ftyp") return "heic";
  return "unknown";
};

const newReceiptPayment = (status) => {
  panel.receipts += 1;
  const occurredAt = new Date().toISOString();
  const payment = {
    id: `pay_r${panel.receipts}`, status, origin: "WHATSAPP", amount: 100, occurredAt, payerName: "Kev** Jul*** Ace****",
    reference: "M08315252", bankLabel: "Nequi", accountLabel: "Nequi", destinationLast4: "6546",
    reportedByPhone: null, reportedByName: "Mock", verifiedAt: status === "VERIFIED" ? occurredAt : null, createdAt: occurredAt, receiptUrl: null,
  };
  panel.payments.unshift({ ...payment, notices: [] });
  return payment;
};

const receiptVerdict = (outcome) => {
  const base = { payment: null, amount: null, title: null, text: null, tip: null, certain: true, destination: null };
  const { notices: _notices, ...original } = panel.payments.find((item) => item.status === "VERIFIED") ?? panel.payments[0];
  switch (outcome) {
    case "REJECTED":
      return {
        ...base, outcome, title: "Eso no es un comprobante", text: "No veo el monto ni el número de una transferencia.",
        tip: "Mándame la pantalla donde el banco confirma el envío",
      };
    case "WRONG_DESTINATION":
      return { ...base, outcome, amount: 85000, destination: "Bancolombia *9921" };
    case "DUPLICATE":
    case "DUPLICATE_MAYBE":
      return { ...base, outcome: "DUPLICATE", payment: original, amount: original.amount, certain: outcome === "DUPLICATE" };
    case "ATTACHED":
      return { ...base, outcome, payment: original, amount: original.amount };
    default: {
      const payment = newReceiptPayment(outcome);
      return { ...base, outcome, payment, amount: payment.amount };
    }
  }
};

const SUSPICIOUS = () => [
  { id: "sus_1", kind: "DUPLICATE", status: "OPEN", amount: 125930, payerName: "Tienda Olymar", reference: "M0831", bankLabel: "Bancolombia", occurredAt: panel.payments[0].occurredAt, attemptedAt: new Date().toISOString(), paymentId: "pay_001" },
  { id: "sus_2", kind: "TAMPERED", status: "OPEN", amount: 250000, payerName: "Pedro Ruiz", reference: "B99812", bankLabel: "Bancolombia", occurredAt: panel.payments[4].occurredAt, attemptedAt: new Date(Date.now() - HOUR).toISOString(), paymentId: "pay_005" },
];

const toPublic = ({ notices: _notices, ...payment }) => payment;

const matchesStatus = (payment, status) => {
  if (!status) return true;
  if (status === "PENDING") return payment.status === "PENDING" && payment.origin !== "BANK";
  if (status === "UNCONFIRMED") return payment.status === "PENDING" && payment.origin === "BANK";
  return payment.status === status;
};

const panelGuard = (req, res) => {
  if (panel.open && isAuthorized(req)) return true;
  error(res, 401, "UNAUTHORIZED", "Inicia sesión.");
  return false;
};

const panelRoutes = (req, res, method, path, query) => {
  if (method === "GET" && path === "/api/v1/dashboard") {
    if (!panelGuard(req, res)) return true;
    const today = bogotaDay(new Date());
    const todays = panel.payments.filter((p) => bogotaDay(new Date(p.occurredAt)) === today);
    const verified = todays.filter((p) => p.status === "VERIFIED");
    send(res, 200, {
      date: today,
      totals: { received: verified.reduce((sum, p) => sum + p.amount, 0), count: todays.length },
      kpis: {
        verified: verified.length,
        pending: todays.filter((p) => matchesStatus(p, "PENDING")).length,
        unconfirmed: todays.filter((p) => matchesStatus(p, "UNCONFIRMED")).length,
        suspicious: SUSPICIOUS().length,
      },
      recent: todays.slice(0, 10).map(toPublic),
      gmail: { connected: true, lastSyncAt: new Date().toISOString(), lastNoticeAt: panel.payments[0].occurredAt },
      phones: { count: state.paired ? 1 : 0, lastEventAt: state.lastNotice?.receivedAt ?? null },
    });
    return true;
  }
  if (method === "GET" && path === "/api/v1/payments") {
    if (!panelGuard(req, res)) return true;
    const page = Math.max(1, Number(query.get("page") ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(query.get("pageSize") ?? 12) || 12));
    const from = query.get("from");
    const to = query.get("to");
    const filtered = panel.payments
      .filter((p) => matchesStatus(p, query.get("status")))
      .filter((p) => !from || new Date(p.occurredAt) >= dayStart(from))
      .filter((p) => !to || new Date(p.occurredAt) < new Date(dayStart(to).getTime() + 24 * HOUR))
      .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
    send(res, 200, {
      data: filtered.slice((page - 1) * pageSize, page * pageSize).map(toPublic),
      page,
      pageSize,
      total: filtered.length,
      totals: { count: filtered.length, amount: filtered.reduce((sum, p) => sum + p.amount, 0) },
    });
    return true;
  }
  const detail = /^\/api\/v1\/payments\/([^/]+)(\/approve)?$/.exec(path);
  if (detail) {
    if (!panelGuard(req, res)) return true;
    const payment = panel.payments.find((p) => p.id === decodeURIComponent(detail[1]));
    if (!payment) return error(res, 404, "NOT_FOUND", "Ese pago no existe."), true;
    if (method === "GET" && !detail[2]) {
      send(res, 200, { ...payment, suspicious: SUSPICIOUS().filter((s) => s.paymentId === payment.id) });
      return true;
    }
    if (method === "POST" && detail[2]) {
      if (payment.status === "VERIFIED") return error(res, 409, "ALREADY_VERIFIED", "Ese pago ya estaba verificado."), true;
      payment.status = "VERIFIED";
      payment.verifiedAt = new Date().toISOString();
      console.log(`[approve] ${payment.id}`);
      send(res, 200, toPublic(payment));
      return true;
    }
  }
  if (method === "GET" && path === "/api/v1/banks") {
    if (!panelGuard(req, res)) return true;
    send(res, 200, ACTIVE_BANKS.map(({ key, nombre, color, prioridad, pideUltimos4 }) => ({ key, nombre, color, prioridad, pideUltimos4 })));
    return true;
  }
  if (method === "GET" && path === "/api/v1/accounts") {
    if (!panelGuard(req, res)) return true;
    send(res, 200, panel.accounts);
    return true;
  }
  if (method === "POST" && path === "/api/v1/accounts") {
    if (!panelGuard(req, res)) return true;
    readJson(req).then((body) => {
      if (body === null) return error(res, 400, "INVALID_JSON", "El cuerpo no es un JSON válido.");
      const { bankKey, last4 = null, label = null } = body;
      if (!ACTIVE_BANKS.some((bank) => bank.key === bankKey)) return error(res, 400, "INVALID_INPUT", "Ese banco no está en la lista.");
      if (last4 !== null && !/^\d{4}$/.test(String(last4))) return error(res, 400, "INVALID_INPUT", "Son los últimos 4 dígitos.");
      const trimmed = typeof label === "string" ? label.trim() : null;
      if (trimmed !== null && trimmed.length > 40) return error(res, 400, "INVALID_INPUT", "Máximo 40 caracteres.");
      const account = { id: randomUUID(), bankKey, last4, label: trimmed || null, createdAt: new Date().toISOString() };
      panel.accounts.push(account);
      console.log(`[accounts] + ${bankKey}`);
      send(res, 201, account);
    });
    return true;
  }
  const accountMatch = /^\/api\/v1\/accounts\/([^/]+)$/.exec(path);
  if (method === "DELETE" && accountMatch) {
    if (!panelGuard(req, res)) return true;
    const id = decodeURIComponent(accountMatch[1]);
    const before = panel.accounts.length;
    panel.accounts = panel.accounts.filter((account) => account.id !== id);
    if (panel.accounts.length === before) return error(res, 404, "NOT_FOUND", "Esa cuenta ya no existe."), true;
    console.log(`[accounts] - ${id}`);
    send(res, 204);
    return true;
  }
  if (method === "GET" && path === "/api/v1/devices") {
    if (!panelGuard(req, res)) return true;
    send(res, 200, state.device ? [{ id: state.device.id, name: state.device.name, createdAt: state.device.pairedAt, lastEventAt: null, lastTestAt: null }] : []);
    return true;
  }
  if (method === "GET" && path === "/api/v1/suspicious") {
    if (!panelGuard(req, res)) return true;
    const data = SUSPICIOUS();
    send(res, 200, { data, total: data.length, totals: { count: data.length } });
    return true;
  }
  if (method === "POST" && path === "/api/v1/receipts") {
    if (!panelGuard(req, res)) return true;
    const contentType = req.headers["content-type"] ?? "(sin tipo)";
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > RECEIPT_LIMIT) tooLarge = true;
      else chunks.push(chunk);
    });
    req.on("end", () => {
      const head = Buffer.concat(chunks).subarray(0, 12);
      const kind = sniff(head);
      const record = { at: new Date().toISOString(), contentType, size, kind };
      panel.uploads.push(record);
      console.log(`[receipts] ${size} bytes · ${contentType} · ${kind}`);
      if (tooLarge) return error(res, 413, "IMAGE_TOO_LARGE", "La imagen pesa más de 10 MB.");
      if (size === 0) return error(res, 400, "IMAGE_MISSING", "No llegó ninguna imagen.");
      const outcome = panel.forcedOutcome ?? (kind === "unknown" || kind === "gif" ? "REJECTED" : "PENDING");
      setTimeout(() => send(res, 200, receiptVerdict(outcome)), 1500);
    });
    return true;
  }
  return false;
};

const routes = {
  "POST /api/v1/devices/pair": async (req, res) => {
    const body = await readJson(req);
    const code = body && typeof body.code === "string" ? body.code : "";
    if (code === RATE_LIMIT_CODE) return error(res, 429, "TOO_MANY_ATTEMPTS", "Demasiados intentos. Espera un minuto.");
    if (code !== VALID_CODE) return error(res, 400, "INVALID_CODE", "Ese código no sirve o ya venció. Pide uno nuevo en el panel.");
    state.paired = true;
    state.device = {
      id: randomUUID(),
      name: typeof body.name === "string" ? body.name : "Android",
      model: typeof body.model === "string" ? body.model : null,
      pairedAt: new Date().toISOString(),
    };
    console.log(`[pair] dispositivo vinculado: ${state.device.name}`);
    send(res, 200, { deviceToken: TOKEN, business: BUSINESS, webUrl: WEB_URL, capture });
  },

  "GET /api/v1/devices/me": async (req, res) => {
    if (!isAuthorized(req)) return error(res, 401, "UNAUTHORIZED", "Este celular se desvinculó desde el panel.");
    send(res, 200, { device: state.device, business: BUSINESS, webUrl: WEB_URL, capture, lastNotice: state.lastNotice });
  },

  "DELETE /api/v1/devices/me": async (req, res) => {
    if (!isAuthorized(req)) return error(res, 401, "UNAUTHORIZED", "Este celular se desvinculó desde el panel.");
    state.paired = false;
    state.device = null;
    console.log("[unpair] dispositivo desvinculado");
    send(res, 204);
  },

  "POST /api/v1/ingest/phone": async (req, res) => {
    const body = await readJson(req);
    const authorized = isAuthorized(req);
    let status;
    let response;
    if (!authorized) {
      status = 401;
      response = { error: { code: "UNAUTHORIZED", message: "Token inválido o revocado." } };
    } else if (state.ingestStatus !== 200) {
      status = state.ingestStatus;
      response = { error: { code: `FORCED_${status}`, message: "Respuesta forzada por /__mode." } };
    } else if (!isValidIngest(body)) {
      status = 400;
      response = { error: { code: "INVALID_BODY", message: "Cuerpo inválido." } };
    } else if (body.source === "test") {
      status = 200;
      response = { ok: true, test: true };
    } else {
      const noticeId = randomUUID();
      const bank = findBank(body);
      state.lastNotice = {
        id: noticeId,
        amount: parseAmount(body.text),
        bankKey: bank?.key ?? null,
        bankName: bank?.nombre ?? body.sender,
        channel: body.source === "sms" ? "SMS" : "PUSH",
        receivedAt: body.receivedAt ?? new Date().toISOString(),
        paymentStatus: "PENDING",
        paymentOrigin: "BANK",
      };
      status = 200;
      response = { ok: true, noticeId };
    }
    state.received.push({ at: new Date().toISOString(), status, authorized, body });
    console.log(`[ingest] ${status}\n${JSON.stringify(body, null, 2)}`);
    send(res, status, response);
  },

  "GET /__received": async (_req, res) => send(res, 200, { count: state.received.length, items: state.received }),

  "DELETE /__received": async (_req, res) => {
    state.received = [];
    send(res, 204);
  },

  "GET /__mode": async (_req, res) => send(res, 200, { status: state.ingestStatus }),

  "POST /__mode": async (req, res) => {
    const body = await readJson(req);
    const status = body && Number(body.status);
    if (![200, 401, 500].includes(status)) return error(res, 400, "INVALID_MODE", "status debe ser 200, 401 o 500.");
    state.ingestStatus = status;
    console.log(`[mode] ingest responde ${status}`);
    send(res, 200, { status });
  },

  "POST /__panel": async (req, res) => {
    const body = await readJson(req);
    panel.open = body?.open !== false;
    console.log(`[panel] rutas del panel ${panel.open ? "abiertas" : "cerradas"} para el celular`);
    send(res, 200, { open: panel.open });
  },

  "POST /__receipt": async (req, res) => {
    const body = await readJson(req);
    const outcome = body?.outcome ?? null;
    if (outcome !== null && !OUTCOMES.includes(outcome)) return error(res, 400, "INVALID_OUTCOME", `outcome debe ser uno de ${OUTCOMES.join(", ")} o null.`);
    panel.forcedOutcome = outcome;
    console.log(`[receipts] outcome forzado: ${outcome ?? "ninguno"}`);
    send(res, 200, { outcome });
  },

  "GET /__receipts": async (_req, res) => send(res, 200, { count: panel.uploads.length, items: panel.uploads }),

  "POST /__unpair": async (_req, res) => {
    state.paired = false;
    state.device = null;
    console.log("[unpair] desvinculado desde el panel");
    send(res, 204);
  },

  "POST /__reset": async (_req, res) => {
    state.paired = true;
    state.device = defaultDevice();
    state.ingestStatus = 200;
    state.received = [];
    state.lastNotice = null;
    panel.payments = makePayments();
    panel.accounts = defaultAccounts();
    panel.receipts = 0;
    panel.open = true;
    panel.forcedOutcome = null;
    panel.uploads = [];
    send(res, 204);
  },
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const path = url.pathname;
  const handler = routes[`${req.method} ${path}`];
  try {
    if (handler) return await handler(req, res);
    if (panelRoutes(req, res, req.method, path, url.searchParams)) return;
    error(res, 404, "NOT_FOUND", "Ruta no encontrada.");
  } catch (cause) {
    console.error(`[error] ${cause instanceof Error ? cause.name : "Error"}`);
    error(res, 500, "INTERNAL", "Error interno del mock.");
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Mock API de SíEntró en http://localhost:${PORT} (emulador: http://10.0.2.2:${PORT})`);
  console.log(`Código de vinculación: ${VALID_CODE} · ${RATE_LIMIT_CODE} fuerza 429`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
