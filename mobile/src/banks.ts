import catalog from "./bancos.json";

export type Bank = {
  key: string;
  nombre: string;
  color: string;
  prioridad: number;
  emailSenders: string[];
  smsSenders: string[];
  smsKeywords: string[];
  appsAndroid: string[];
  pideUltimos4: boolean;
};

export type CaptureLists = {
  smsSenders: string[];
  smsKeywords: string[];
  packages: string[];
  bankNames: string[];
};

export const BANKS: readonly Bank[] = catalog.bancos;

const unique = (values: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const value = raw.trim();
    const key = value.toLowerCase();
    if (value.length === 0 || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
};

export const buildCaptureLists = (banks: readonly Bank[] = BANKS, extraPackages: string[] = []): CaptureLists => ({
  smsSenders: unique(banks.flatMap((bank) => bank.smsSenders)),
  smsKeywords: unique(banks.flatMap((bank) => bank.smsKeywords)),
  packages: unique([...banks.flatMap((bank) => bank.appsAndroid), ...extraPackages]),
  bankNames: unique(banks.map((bank) => bank.nombre)),
});

export const DEV_NOTIFICATION_PACKAGES = ["com.android.shell"];

export const CAPTURE_LISTS: CaptureLists = buildCaptureLists(BANKS, __DEV__ ? DEV_NOTIFICATION_PACKAGES : []);
