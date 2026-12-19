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

const catalog = JSON.parse(readFileSync(new URL("../src/bancos.json", import.meta.url), "utf8"));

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
    send(res, 204);
  },
};

const server = createServer(async (req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  const handler = routes[`${req.method} ${path}`];
  try {
    if (handler) return await handler(req, res);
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
