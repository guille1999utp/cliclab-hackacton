// Solo la API de Gmail: importar `googleapis` completo carga cientos de APIs en memoria.
import { auth as googleAuth, gmail, type gmail_v1 } from "googleapis/build/src/apis/gmail/index.js";
import { auth, GMAIL_SCOPE } from "../auth.js";
import { config } from "../config.js";
import { prisma } from "../db.js";

/** Gmail conectado = cuenta de Google vinculada con el permiso de lectura. */
export const gmailAccount = { providerId: "google", scope: { contains: GMAIL_SCOPE } };

export const gmailConfigured = Boolean(config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET);

/** El dueño quitó el permiso o Google lo venció: solo se arregla reconectando. */
export class GmailAccessLostError extends Error {
  override name = "GmailAccessLostError";
}

export async function isGmailConnected(userId: string): Promise<boolean> {
  return (await prisma.account.count({ where: { userId, ...gmailAccount } })) > 0;
}

interface GoogleAccount {
  id: string;
  userId: string;
  refreshToken: string | null;
}

export async function gmailFor(account: GoogleAccount): Promise<gmail_v1.Gmail> {
  const client = new googleAuth.OAuth2(config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET);
  client.setCredentials({ access_token: await accessToken(account) });
  return gmail({ version: "v1", auth: client, timeout: 15_000 });
}

async function accessToken(account: GoogleAccount): Promise<string> {
  try {
    const { accessToken } = await auth.api.getAccessToken({ body: { accountId: account.id, userId: account.userId } });
    return accessToken;
  } catch (err) {
    // Better Auth responde igual si Google quitó el permiso o si falló la red: hay que distinguirlos.
    if (await isRefreshRevoked(account.refreshToken)) throw new GmailAccessLostError();
    throw err;
  }
}

async function isRefreshRevoked(refreshToken: string | null): Promise<boolean> {
  if (!refreshToken) return true;
  const client = new googleAuth.OAuth2(config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET);
  client.setCredentials({ refresh_token: refreshToken });
  try {
    await client.getAccessToken();
    return false;
  } catch (err) {
    return (err as { response?: { data?: { error?: string } } }).response?.data?.error === "invalid_grant";
  }
}

export const isUnauthorized = (err: unknown) => {
  const e = err as { status?: number; response?: { status?: number } };
  return (e.response?.status ?? e.status) === 401;
};
