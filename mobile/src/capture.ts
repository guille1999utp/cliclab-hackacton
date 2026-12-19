import { requireOptionalNativeModule } from "expo";

export type CaptureConfig = {
  apiUrl: string;
  token: string;
  smsSenders: string[];
  smsKeywords: string[];
  packages: string[];
  bankNames: string[];
};

export type KeepAliveStatus = {
  manufacturer: string;
  brand: string;
  ignoringBatteryOptimizations: boolean;
  needsAutostart: boolean;
  hasAutostartScreen: boolean;
};

export type EntryChannel = "sms" | "push" | "test";

export type EntryResult = "SENT" | "QUEUED" | "DROPPED";

export type Entry = {
  at: string;
  channel: EntryChannel;
  sender: string;
  preview: string;
  result: EntryResult;
};

export type TestKind = "test" | "push-nequi";

export type CaptureModule = {
  configure(config: CaptureConfig): void;
  clear(): void;
  isConfigured(): boolean;
  hasSmsPermission(): boolean;
  requestSmsPermission(): Promise<boolean>;
  hasNotificationAccess(): boolean;
  openNotificationAccessSettings(): boolean;
  getKeepAliveStatus(): KeepAliveStatus;
  openBatterySettings(): boolean;
  openAutostartSettings(): boolean;
  openAppSettings(): boolean;
  getActivity(): Entry[];
  sendTest(kind: TestKind): Promise<EntryResult>;
};

export const Capture: CaptureModule | null = requireOptionalNativeModule<CaptureModule>("Capture");

export const isCaptureAvailable = Capture !== null;

export const CAPTURE_UNAVAILABLE_MESSAGE = "Esta versión de la app no trae el lector. Instala el APK nuevo.";
