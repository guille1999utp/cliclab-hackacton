import { z } from "zod";

// En local las variables salen de api/.env; en Railway ya vienen en el entorno.
try {
  process.loadEnvFile();
} catch {
  // Sin archivo .env: se usan las variables del entorno.
}

/** `CLAVE=` (vacía) cuenta como no definida. */
const optional = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());
const flag = z.preprocess((v) => v === "true" || v === "1", z.boolean());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  WEB_URL: z.url(),
  RESEND_API_KEY: optional,
  EMAIL_FROM: z.string().default("SíEntró <onboarding@resend.dev>"),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  GOOGLE_GENERATIVE_AI_API_KEY: optional,
  AI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  SUPABASE_URL: optional,
  SUPABASE_SERVICE_ROLE_KEY: optional,
  KAPSO_API_KEY: optional,
  KAPSO_PHONE_NUMBER_ID: optional,
  KAPSO_WEBHOOK_SECRET: optional,
  GMAIL_SYNC_SECONDS: z.coerce.number().min(5).default(10),
  NOT_FOUND_AFTER_MINUTES: z.coerce.number().min(1).default(10),
  ENABLE_DEV_TOOLS: flag.default(false),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const missing = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Faltan variables de entorno o están mal (mira api/.env.example):\n${missing}`);
}

export const APP_NAME = "SíEntró";
export const config = parsed.data;
export type Config = typeof config;

/** Para llaves que solo hacen falta al usar una función concreta. */
export function requireConfig<K extends keyof Config>(key: K): NonNullable<Config[K]> {
  const value = config[key];
  if (value === undefined || value === null) throw new Error(`Falta ${key} en api/.env`);
  return value as NonNullable<Config[K]>;
}
