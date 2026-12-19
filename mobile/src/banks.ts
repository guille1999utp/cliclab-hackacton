import catalog from "./bancos.json";

/** Nombre y color para pintar. A quién escuchar lo manda el API al vincular el celular. */
export type Bank = {
  key: string;
  nombre: string;
  color: string;
};

export type CaptureLists = {
  smsSenders: string[];
  smsKeywords: string[];
  packages: string[];
  bankNames: string[];
};

export const BANKS: readonly Bank[] = catalog.bancos;

export const DEV_NOTIFICATION_PACKAGES = ["com.android.shell"];
