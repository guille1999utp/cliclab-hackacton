import * as SecureStore from "expo-secure-store";

import { DEV_NOTIFICATION_PACKAGES, type CaptureLists } from "./banks";
import { Capture } from "./capture";
import { API_URL } from "./config";

export const UNPAIRED_NOTICE_PARAM = "desvinculado";

export type Pairing = {
  token: string;
  businessName: string;
  webUrl: string;
  capture: CaptureLists;
};

const KEY_TOKEN = "sientro.token";
const KEY_INFO = "sientro.pairing";
const KEY_CAPTURE = "sientro.capture";
const KEY_SERVER = "sientro.server";
const KEY_SMS_DENIALS = "sientro.smsDenials";

type StoredInfo = { businessName: string; webUrl: string };

let cachedPairing: Pairing | null | undefined;
let cachedServer: string | undefined;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const parseJson = (raw: string | null): unknown => {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const parseCaptureLists = (value: unknown): CaptureLists | null => {
  if (!isRecord(value)) return null;
  const { smsSenders, smsKeywords, packages, bankNames } = value;
  if (!isStringArray(smsSenders) || !isStringArray(smsKeywords) || !isStringArray(packages) || !isStringArray(bankNames)) {
    return null;
  }
  return { smsSenders, smsKeywords, packages, bankNames };
};

const parseInfo = (value: unknown): StoredInfo | null => {
  if (!isRecord(value)) return null;
  const { businessName, webUrl } = value;
  if (typeof businessName !== "string") return null;
  return { businessName, webUrl: typeof webUrl === "string" ? webUrl : "" };
};

export const withDevPackages = (lists: CaptureLists): CaptureLists => {
  if (!__DEV__) return lists;
  const missing = DEV_NOTIFICATION_PACKAGES.filter((pkg) => !lists.packages.includes(pkg));
  return missing.length === 0 ? lists : { ...lists, packages: [...lists.packages, ...missing] };
};

export const sameCaptureLists = (a: CaptureLists, b: CaptureLists): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

export const normalizeServerUrl = (raw: string): string | null => {
  const value = raw.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/i.test(value)) return null;
  return value;
};

export const getServerUrl = async (): Promise<string> => {
  if (cachedServer !== undefined) return cachedServer;
  const stored = await SecureStore.getItemAsync(KEY_SERVER);
  const resolved = stored !== null && normalizeServerUrl(stored) !== null ? stored : API_URL;
  cachedServer = resolved;
  return resolved;
};

export const isCustomServer = async (): Promise<boolean> => (await getServerUrl()) !== API_URL;

const configureNative = (pairing: Pairing, apiUrl: string): void => {
  if (Capture === null) return;
  try {
    Capture.configure({ apiUrl, token: pairing.token, ...withDevPackages(pairing.capture) });
  } catch {
    return;
  }
};

export const loadPairing = async (): Promise<Pairing | null> => {
  if (cachedPairing !== undefined) return cachedPairing;
  const [token, info, capture] = await Promise.all([
    SecureStore.getItemAsync(KEY_TOKEN),
    SecureStore.getItemAsync(KEY_INFO),
    SecureStore.getItemAsync(KEY_CAPTURE),
  ]);
  const parsedInfo = parseInfo(parseJson(info));
  const parsedCapture = parseCaptureLists(parseJson(capture));
  cachedPairing =
    token !== null && token.length > 0 && parsedInfo !== null && parsedCapture !== null
      ? { token, ...parsedInfo, capture: withDevPackages(parsedCapture) }
      : null;
  return cachedPairing;
};

export const savePairing = async (pairing: Pairing): Promise<Pairing> => {
  const normalized: Pairing = { ...pairing, capture: withDevPackages(pairing.capture) };
  const info: StoredInfo = { businessName: normalized.businessName, webUrl: normalized.webUrl };
  await Promise.all([
    SecureStore.setItemAsync(KEY_TOKEN, normalized.token),
    SecureStore.setItemAsync(KEY_INFO, JSON.stringify(info)),
    SecureStore.setItemAsync(KEY_CAPTURE, JSON.stringify(normalized.capture)),
  ]);
  cachedPairing = normalized;
  configureNative(normalized, await getServerUrl());
  return normalized;
};

export const ensureNativeConfigured = async (): Promise<void> => {
  const pairing = await loadPairing();
  if (pairing === null || Capture === null) return;
  let configured = false;
  try {
    configured = Capture.isConfigured();
  } catch {
    configured = false;
  }
  if (!configured) configureNative(pairing, await getServerUrl());
};

export const reconfigureNative = async (): Promise<void> => {
  const pairing = await loadPairing();
  if (pairing === null) return;
  configureNative(pairing, await getServerUrl());
};

export const setServerUrl = async (url: string | null): Promise<string> => {
  const resolved = url === null ? API_URL : url;
  if (resolved === API_URL) {
    await SecureStore.deleteItemAsync(KEY_SERVER);
  } else {
    await SecureStore.setItemAsync(KEY_SERVER, resolved);
  }
  cachedServer = resolved;
  await reconfigureNative();
  return resolved;
};

export const clearPairing = async (): Promise<void> => {
  try {
    Capture?.clear();
  } catch {}
  await Promise.all([
    SecureStore.deleteItemAsync(KEY_TOKEN),
    SecureStore.deleteItemAsync(KEY_INFO),
    SecureStore.deleteItemAsync(KEY_CAPTURE),
    SecureStore.deleteItemAsync(KEY_SMS_DENIALS),
  ]);
  cachedPairing = null;
};

export const getSmsDenials = async (): Promise<number> => {
  const raw = await SecureStore.getItemAsync(KEY_SMS_DENIALS);
  const value = raw === null ? 0 : Number(raw);
  return Number.isFinite(value) ? value : 0;
};

export const setSmsDenials = async (count: number): Promise<void> => {
  await SecureStore.setItemAsync(KEY_SMS_DENIALS, String(count));
};
