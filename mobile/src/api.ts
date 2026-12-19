import type { CaptureLists } from "./banks";
import { loadPairing, getServerUrl, parseCaptureLists } from "./pairing";

export type ApiErrorCode = "INVALID_CODE" | "RATE_LIMITED" | "UNAUTHORIZED" | "NETWORK" | "SERVER";

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number | null;

  constructor(code: ApiErrorCode, status: number | null) {
    super(code);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export type PairResponse = {
  deviceToken: string;
  businessName: string;
  webUrl: string;
  capture: CaptureLists;
};

export type LastNotice = {
  amount: number | null;
  bankName: string;
  channel: string | null;
  receivedAt: string | null;
  paymentStatus: string | null;
  paymentOrigin: string | null;
};

export type DeviceStatus = {
  businessName: string | null;
  webUrl: string | null;
  capture: CaptureLists | null;
  lastNotice: LastNotice | null;
};

const TIMEOUT_MS = 10_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const stringOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null);

const request = async (path: string, init: { method: string; body?: unknown; token?: string }): Promise<unknown> => {
  const baseUrl = await getServerUrl();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  if (init.token !== undefined) headers.Authorization = `Bearer ${init.token}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1${path}`, {
      method: init.method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError("NETWORK", null);
  } finally {
    clearTimeout(timer);
  }
  const raw = await response.text().catch(() => "");
  let payload: unknown = null;
  if (raw.length > 0) {
    try {
      payload = JSON.parse(raw) as unknown;
    } catch {
      payload = null;
    }
  }
  if (response.ok) return payload;
  const errorCode = isRecord(payload) && isRecord(payload.error) ? payload.error.code : null;
  if (response.status === 401) throw new ApiError("UNAUTHORIZED", 401);
  if (response.status === 429) throw new ApiError("RATE_LIMITED", 429);
  if (response.status === 400 || errorCode === "INVALID_CODE") throw new ApiError("INVALID_CODE", response.status);
  throw new ApiError("SERVER", response.status);
};

const requireToken = async (): Promise<string> => {
  const pairing = await loadPairing();
  if (pairing === null) throw new ApiError("UNAUTHORIZED", null);
  return pairing.token;
};

export const pair = async (code: string, name: string, model: string | null): Promise<PairResponse> => {
  const payload = await request("/devices/pair", { method: "POST", body: { code, name, model } });
  if (!isRecord(payload)) throw new ApiError("SERVER", null);
  const token = payload.deviceToken;
  const business = isRecord(payload.business) ? payload.business : null;
  const capture = parseCaptureLists(payload.capture);
  if (typeof token !== "string" || token.length === 0 || capture === null) throw new ApiError("SERVER", null);
  return {
    deviceToken: token,
    businessName: stringOrNull(business?.name) ?? "",
    webUrl: stringOrNull(payload.webUrl) ?? "",
    capture,
  };
};

const parseLastNotice = (value: unknown): LastNotice | null => {
  if (!isRecord(value)) return null;
  const amount = typeof value.amount === "number" && Number.isFinite(value.amount) ? value.amount : null;
  return {
    amount,
    bankName: stringOrNull(value.bankName) ?? stringOrNull(value.bankKey) ?? "",
    channel: stringOrNull(value.channel),
    receivedAt: stringOrNull(value.receivedAt),
    paymentStatus: stringOrNull(value.paymentStatus),
    paymentOrigin: stringOrNull(value.paymentOrigin),
  };
};

export const getMe = async (): Promise<DeviceStatus> => {
  const payload = await request("/devices/me", { method: "GET", token: await requireToken() });
  if (!isRecord(payload)) return { businessName: null, webUrl: null, capture: null, lastNotice: null };
  const business = isRecord(payload.business) ? payload.business : null;
  return {
    businessName: stringOrNull(business?.name),
    webUrl: stringOrNull(payload.webUrl),
    capture: parseCaptureLists(payload.capture),
    lastNotice: parseLastNotice(payload.lastNotice),
  };
};

export const unpair = async (): Promise<void> => {
  await request("/devices/me", { method: "DELETE", token: await requireToken() });
};
