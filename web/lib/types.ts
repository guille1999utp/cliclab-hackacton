/** Formas exactas de /api/v1 (guias/PLAN.md §7). Fechas en ISO UTC, montos como número. */

export type PaymentStatus = "VERIFIED" | "PENDING" | "NOT_FOUND";
export type PaymentOrigin = "WHATSAPP" | "BANK" | "MANUAL";
export type NoticeChannel = "EMAIL" | "SMS" | "PUSH" | "SIMULATED";
export type NoticeKind = "INCOME_RECEIVED" | "STATEMENT_OR_BILL" | "OUTGOING" | "SECURITY_OR_CODE" | "MARKETING" | "OTHER";
export type NoticeStatus = "UNMATCHED" | "MATCHED" | "IGNORED";
export type SuspiciousKind = "DUPLICATE" | "NOT_FOUND" | "TAMPERED" | "WRONG_DESTINATION";
export type SuspiciousStatus = "OPEN" | "RESOLVED" | "DISMISSED";
/** Filtro de /pagos. UNCONFIRMED = PENDING con origin BANK; PENDING = sin esos. */
export type PaymentFilter = PaymentStatus | "UNCONFIRMED";

export interface Business {
  id: string;
  name: string;
  holderName: string | null;
  gmailEmail: string | null;
  gmailLastSyncAt: string | null;
  createdAt: string;
}

export interface Me {
  user: { id: string; name: string; email: string; image: string | null };
  business: Business | null;
  gmail: { connected: boolean; email: string | null; lastSyncAt: string | null };
}

export interface Bank {
  key: string;
  nombre: string;
  color: string;
  prioridad: number;
  pideUltimos4: boolean;
}

export interface ReceivingAccount {
  id: string;
  bankKey: string;
  last4: string | null;
  label: string | null;
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  role: "OWNER" | "CASHIER";
  active: boolean;
}

export interface Payment {
  id: string;
  status: PaymentStatus;
  origin: PaymentOrigin;
  amount: number;
  occurredAt: string;
  payerName: string | null;
  reference: string | null;
  bankLabel: string | null;
  accountLabel: string | null;
  destinationLast4: string | null;
  reportedByPhone: string | null;
  reportedByName: string | null;
  verifiedAt: string | null;
  createdAt: string;
  /** /api/v1/payments/:id/receipt si tiene imagen. */
  receiptUrl: string | null;
}

/** Lo que responde `POST /receipts` al subir un comprobante desde el panel. */
export interface ReceiptVerdict {
  outcome: "VERIFIED" | "PENDING" | "DUPLICATE" | "WRONG_DESTINATION" | "ATTACHED" | "REJECTED";
  /** El pago que quedó, o el original si está repetido. */
  payment: Payment | null;
  amount: number | null;
  /** Solo en `REJECTED`: por qué no sirvió la imagen. */
  title: string | null;
  text: string | null;
  tip: string | null;
  /** `false`: se parece a otro pago, pero no es seguro que sea el mismo. */
  certain: boolean;
  destination: string | null;
}

/** Plata que acaba de entrar, lista para anunciarse. */
export interface Incoming {
  id: string;
  amount: number;
  payerName: string | null;
  bankLabel: string | null;
}

export interface BankNotice {
  id: string;
  channel: NoticeChannel;
  bankKey: string | null;
  bankLabel: string | null;
  isIncome: boolean;
  kind: NoticeKind;
  amount: number | null;
  occurredAt: string | null;
  receivedAt: string;
  payerName: string | null;
  reference: string | null;
  excerpt: string;
  status: NoticeStatus;
  paymentId: string | null;
  /** Estado del pago al que quedó pegado, para saber si ya tiene comprobante. */
  paymentStatus: PaymentStatus | null;
}

export interface SuspiciousAttempt {
  id: string;
  kind: SuspiciousKind;
  status: SuspiciousStatus;
  amount: number | null;
  payerName: string | null;
  reference: string | null;
  bankLabel: string | null;
  occurredAt: string | null;
  attemptedAt: string;
  reportedByPhone: string | null;
  reportedByName: string | null;
  reason: string;
  paymentId: string | null;
  originalPayment: { id: string; amount: number; occurredAt: string } | null;
  /** Imagen del pago original o del pago relacionado, si hay. */
  receiptUrl: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export interface PaymentDetail extends Payment {
  notices: BankNotice[];
  suspicious: SuspiciousAttempt[];
}

export interface Dashboard {
  date: string;
  /** `received` es lo verificado; `entered`, todo lo que entró por el banco. */
  totals: { received: number; entered?: number; count: number };
  kpis: { verified: number; pending: number; unconfirmed: number; suspicious: number };
  /** `verified` es todo lo que entró por el banco, con o sin comprobante. */
  byHour: { hour: number; verified: number; pending: number }[];
  recent: Payment[];
  gmail: { connected: boolean; lastSyncAt: string | null; lastNoticeAt: string | null };
  phones: { count: number; lastEventAt: string | null };
}

/** Lo de varios días. Todo cuenta solo la plata que entró, salvo `missing`. */
export interface Insights {
  yesterdaySoFar: number;
  week: Bucket;
  previousWeek: Bucket;
  days: (Bucket & { day: string; missing: number })[];
  banks: (Bucket & { name: string })[];
  payers: (Bucket & { name: string })[];
  receipts: { verified: number; pending: number; notFound: number };
  heat: { weekday: number; hour: number; count: number }[];
}

export interface Bucket {
  count: number;
  amount: number;
}

export interface PaymentPage {
  data: Payment[];
  page: number;
  pageSize: number;
  total: number;
  /** `amount` y `received` son solo lo que entró por el banco; `count` es toda la lista. */
  totals: Bucket & { received: number; byStatus: Record<PaymentFilter, Bucket> };
}

export interface SuspiciousPage {
  data: SuspiciousAttempt[];
  total: number;
  /** Siempre sobre los intentos OPEN, sin importar el filtro. */
  totals: Bucket & { byKind: Record<SuspiciousKind, number> };
}

export interface NoticePage {
  data: BankNotice[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Device {
  id: string;
  name: string;
  createdAt: string;
  lastEventAt: string | null;
  lastTestAt: string | null;
}

export interface PairingCode {
  code: string;
  expiresAt: string;
}

/** Respuesta de POST /dev/notice. `outcome`: cruzó con un comprobante o quedó sin él. */
export interface DevNoticeResult {
  notice: BankNotice;
  payment: Payment | null;
  outcome: "MATCHED" | "CREATED";
}
