import { BANKS } from "./banks";
import { getServerUrl, loadPairing } from "./pairing";

export type PanelErrorCode = "UNAVAILABLE" | "NOT_FOUND" | "CONFLICT" | "NETWORK" | "SERVER" | "TOO_LARGE" | "EMPTY";

export class PanelError extends Error {
  readonly code: PanelErrorCode;

  constructor(code: PanelErrorCode) {
    super(code);
    this.name = "PanelError";
    this.code = code;
  }
}

export type Payment = {
  id: string;
  status: string;
  origin: string;
  amount: number;
  occurredAt: string | null;
  payerName: string | null;
  reference: string | null;
  bankLabel: string | null;
  accountLabel: string | null;
  destinationLast4: string | null;
  verifiedAt: string | null;
};

export type Notice = { id: string; channel: string; bankLabel: string | null; receivedAt: string | null };

export type PaymentDetail = Payment & { notices: Notice[]; suspiciousCount: number };

export type Dashboard = {
  received: number;
  count: number;
  suspicious: number;
  recent: Payment[];
  gmailConnected: boolean;
  phones: number;
};

export type PaymentFilter = "VERIFIED" | "PENDING" | "UNCONFIRMED" | "NOT_FOUND";

export type PaymentPage = { data: Payment[]; page: number; total: number };

export type Device = { id: string; name: string; lastEventAt: string | null };

export type Suspicious = {
  id: string;
  kind: string;
  amount: number | null;
  payerName: string | null;
  bankLabel: string | null;
  attemptedAt: string | null;
  paymentId: string | null;
};

export type ReceiptOutcome = "VERIFIED" | "PENDING" | "ATTACHED" | "DUPLICATE" | "WRONG_DESTINATION" | "REJECTED";

export type ReceiptResult = {
  outcome: ReceiptOutcome;
  payment: Payment | null;
  amount: number | null;
  title: string | null;
  text: string | null;
  tip: string | null;
  certain: boolean;
  destination: string | null;
};

export type ReceiptFile = { uri: string; name: string; mimeType: string };

const TIMEOUT_MS = 12_000;
const UPLOAD_TIMEOUT_MS = 60_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const str = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

const errorFor = (status: number): PanelError => {
  if (status === 401 || status === 403) return new PanelError("UNAVAILABLE");
  if (status === 404) return new PanelError("NOT_FOUND");
  if (status === 409) return new PanelError("CONFLICT");
  if (status === 413) return new PanelError("TOO_LARGE");
  if (status === 400) return new PanelError("EMPTY");
  return new PanelError("SERVER");
};

const parseBody = (raw: string): unknown => {
  if (raw.length === 0) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
};

const authHeader = async (): Promise<string> => {
  const pairing = await loadPairing();
  if (pairing === null) throw new PanelError("UNAVAILABLE");
  return `Bearer ${pairing.token}`;
};

const call = async (path: string, method: "GET" | "POST" = "GET"): Promise<unknown> => {
  const [baseUrl, authorization] = await Promise.all([getServerUrl(), authHeader()]);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1${path}`, {
      method,
      headers: { Accept: "application/json", Authorization: authorization },
      signal: controller.signal,
    });
  } catch {
    throw new PanelError("NETWORK");
  } finally {
    clearTimeout(timer);
  }
  const raw = await response.text().catch(() => "");
  if (!response.ok) throw errorFor(response.status);
  return parseBody(raw);
};

const parsePayment = (value: unknown): Payment | null => {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const status = str(value.status);
  if (id === null || status === null) return null;
  return {
    id,
    status,
    origin: str(value.origin) ?? "",
    amount: num(value.amount) ?? 0,
    occurredAt: str(value.occurredAt),
    payerName: str(value.payerName),
    reference: str(value.reference),
    bankLabel: str(value.bankLabel),
    accountLabel: str(value.accountLabel),
    destinationLast4: str(value.destinationLast4),
    verifiedAt: str(value.verifiedAt),
  };
};

const parsePayments = (value: unknown): Payment[] =>
  Array.isArray(value) ? value.map(parsePayment).filter((item): item is Payment => item !== null) : [];

const parseNotice = (value: unknown): Notice | null => {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const channel = str(value.channel);
  if (id === null || channel === null) return null;
  return { id, channel, bankLabel: str(value.bankLabel), receivedAt: str(value.receivedAt) };
};

export const getDashboard = async (): Promise<Dashboard> => {
  const payload = await call("/dashboard");
  if (!isRecord(payload)) throw new PanelError("SERVER");
  const totals = isRecord(payload.totals) ? payload.totals : {};
  const kpis = isRecord(payload.kpis) ? payload.kpis : {};
  const gmail = isRecord(payload.gmail) ? payload.gmail : {};
  const phones = isRecord(payload.phones) ? payload.phones : {};
  return {
    received: num(totals.received) ?? 0,
    count: num(totals.count) ?? 0,
    suspicious: num(kpis.suspicious) ?? 0,
    recent: parsePayments(payload.recent),
    gmailConnected: gmail.connected === true,
    phones: num(phones.count) ?? 0,
  };
};

export const getPayments = async (query: {
  status: PaymentFilter | null;
  from: string | null;
  page: number;
  pageSize: number;
}): Promise<PaymentPage> => {
  const params = [`page=${query.page}`, `pageSize=${query.pageSize}`];
  if (query.status !== null) params.push(`status=${query.status}`);
  if (query.from !== null) params.push(`from=${query.from}`);
  const payload = await call(`/payments?${params.join("&")}`);
  if (!isRecord(payload)) throw new PanelError("SERVER");
  return { data: parsePayments(payload.data), page: num(payload.page) ?? query.page, total: num(payload.total) ?? 0 };
};

export const getPayment = async (id: string): Promise<PaymentDetail> => {
  const payload = await call(`/payments/${encodeURIComponent(id)}`);
  const payment = parsePayment(payload);
  if (payment === null || !isRecord(payload)) throw new PanelError("SERVER");
  const notices = Array.isArray(payload.notices)
    ? payload.notices.map(parseNotice).filter((item): item is Notice => item !== null)
    : [];
  const suspiciousCount = Array.isArray(payload.suspicious) ? payload.suspicious.length : 0;
  return { ...payment, notices, suspiciousCount };
};

export const approvePayment = async (id: string): Promise<Payment> => {
  const payload = await call(`/payments/${encodeURIComponent(id)}/approve`, "POST");
  const payment = parsePayment(payload);
  if (payment === null) throw new PanelError("SERVER");
  return payment;
};

export const getBankNames = async (): Promise<string[]> => {
  const payload = await call("/accounts");
  if (!Array.isArray(payload)) return [];
  const names = payload
    .filter(isRecord)
    .map((account) => {
      const key = str(account.bankKey);
      return BANKS.find((bank) => bank.key === key)?.nombre ?? str(account.label) ?? key;
    })
    .filter((name): name is string => name !== null);
  return [...new Set(names)];
};

export const getDevices = async (): Promise<Device[]> => {
  const payload = await call("/devices");
  if (!Array.isArray(payload)) return [];
  return payload
    .filter(isRecord)
    .map((device) => ({ id: str(device.id) ?? "", name: str(device.name) ?? "Android", lastEventAt: str(device.lastEventAt) }))
    .filter((device) => device.id.length > 0);
};

export const getSuspicious = async (): Promise<Suspicious[]> => {
  const payload = await call("/suspicious?pageSize=50");
  const data = isRecord(payload) && Array.isArray(payload.data) ? payload.data : [];
  return data.filter(isRecord).map((item) => ({
    id: str(item.id) ?? "",
    kind: str(item.kind) ?? "",
    amount: num(item.amount),
    payerName: str(item.payerName),
    bankLabel: str(item.bankLabel),
    attemptedAt: str(item.attemptedAt),
    paymentId: str(item.paymentId),
  }));
};

const RECEIPT_OUTCOMES: readonly ReceiptOutcome[] = ["VERIFIED", "PENDING", "ATTACHED", "DUPLICATE", "WRONG_DESTINATION", "REJECTED"];

const parseReceipt = (value: unknown): ReceiptResult => {
  if (!isRecord(value)) throw new PanelError("SERVER");
  const outcome = RECEIPT_OUTCOMES.find((item) => item === value.outcome);
  if (outcome === undefined) throw new PanelError("SERVER");
  return {
    outcome,
    payment: parsePayment(value.payment),
    amount: num(value.amount),
    title: str(value.title),
    text: str(value.text),
    tip: str(value.tip),
    certain: value.certain !== false,
    destination: str(value.destination),
  };
};

/** POST /api/v1/receipts: the body is the image itself, streamed from its local uri. */
export const uploadReceipt = async (file: ReceiptFile, onProgress: (fraction: number) => void): Promise<ReceiptResult> => {
  const [baseUrl, authorization] = await Promise.all([getServerUrl(), authHeader()]);
  const body: { uri: string } = { uri: file.uri };
  return new Promise<ReceiptResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${baseUrl}/api/v1/receipts`);
    xhr.setRequestHeader("Authorization", authorization);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("Content-Type", file.mimeType);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(errorFor(xhr.status));
        return;
      }
      try {
        resolve(parseReceipt(parseBody(typeof xhr.responseText === "string" ? xhr.responseText : "")));
      } catch (cause) {
        reject(cause instanceof PanelError ? cause : new PanelError("SERVER"));
      }
    };
    xhr.onerror = () => reject(new PanelError("NETWORK"));
    xhr.ontimeout = () => reject(new PanelError("NETWORK"));
    xhr.send(body);
  });
};
