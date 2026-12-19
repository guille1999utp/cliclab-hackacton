import type { gmail_v1 } from "googleapis/build/src/apis/gmail/index.js";
import { bankForSender, banks } from "../banks/catalog.js";
import { prisma } from "../db.js";
import { HttpError } from "../lib/http-error.js";
import { errorTag } from "../lib/text.js";
import { ingestNotice } from "../notices/ingest.js";
import { GmailAccessLostError, gmailAccount, gmailConfigured, gmailFor, isUnauthorized } from "./client.js";
import { header, isSpoofed, messageText } from "./message.js";

const MINUTE_MS = 60_000;
const FIRST_SYNC_MS = 24 * 60 * MINUTE_MS;
const PAGE_SIZE = 50;
const MAX_PAGES = 5;
const PARALLEL = 4;
/** Un correo que no se deja leer no puede frenar el cursor para siempre. */
const GIVE_UP_MS = 60 * MINUTE_MS;

const senders = [...new Set(banks.flatMap((b) => b.emailSenders))].join(" OR ");

/** «Revisado hace…» no necesita más precisión, y así no se escribe cada segundo. */
const STAMP_MS = 15_000;
/** Si Gmail pide calma, ese negocio descansa. Se dobla con cada fallo seguido. */
const REST_MS = 5_000;
const MAX_REST_MS = 2 * MINUTE_MS;

const running = new Map<string, Promise<void>>();
const resting = new Map<string, { until: number; ms: number }>();

/**
 * Una vuelta del job, cada segundo: todos los negocios con Gmail conectado a la vez,
 * para que un buzón lento no atrase a los demás. Cada vuelta gasta 5 de las 250
 * unidades por segundo que Gmail da a cada usuario.
 */
export async function syncAllGmail(): Promise<void> {
  if (!gmailConfigured) return;
  const businesses = await prisma.business.findMany({ where: { owner: { accounts: { some: gmailAccount } } }, select: { id: true } });
  for (const { id } of businesses) {
    const rest = resting.get(id);
    if (running.has(id) || (rest && rest.until > Date.now())) continue;
    // Sin esperar: la vuelta del próximo segundo salta los que sigan leyendo.
    syncGmail(id).then(
      () => resting.delete(id),
      (err) => {
        const ms = Math.min(rest ? rest.ms * 2 : REST_MS, MAX_REST_MS);
        resting.set(id, { until: Date.now() + ms, ms });
        console.error(`[job:gmailSync] negocio ${id}: ${errorTag(err)}`);
      },
    );
  }
}

/** Lee los correos nuevos de un negocio. El job y el botón «Revisar ahora» comparten la misma vuelta. */
export function syncGmail(businessId: string): Promise<void> {
  const current = running.get(businessId);
  if (current) return current;
  const run = syncOnce(businessId).finally(() => running.delete(businessId));
  running.set(businessId, run);
  return run;
}

async function syncOnce(businessId: string): Promise<void> {
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
  const account = await prisma.account.findFirst({
    where: { userId: business.ownerId, ...gmailAccount },
    orderBy: { updatedAt: "desc" },
  });
  if (!account || !gmailConfigured) throw new HttpError(409, "GMAIL_NOT_CONNECTED", "Primero conecta tu Gmail.");

  try {
    const gmail = await gmailFor(account);
    let { gmailEmail, gmailCursorAt } = business;
    const lastSync = business.gmailLastSyncAt;
    let stale = !lastSync || Date.now() - lastSync.getTime() > STAMP_MS;
    // La cuenta cambió desde la última vuelta: pudo conectar otro Gmail, y ese se lee desde cero.
    if (!gmailEmail || !lastSync || account.updatedAt > lastSync) {
      stale = true;
      const { data } = await gmail.users.getProfile({ userId: "me" });
      if (gmailEmail && data.emailAddress !== gmailEmail) gmailCursorAt = null;
      gmailEmail = data.emailAddress ?? null;
    }
    const cursor = await readInbox(gmail, businessId, gmailCursorAt);
    if (stale || cursor?.getTime() !== gmailCursorAt?.getTime()) {
      await prisma.business.update({ where: { id: businessId }, data: { gmailEmail, gmailCursorAt: cursor, gmailLastSyncAt: new Date() } });
    }
  } catch (err) {
    if (!(err instanceof GmailAccessLostError) && !isUnauthorized(err)) throw err;
    // Sin la fila, /me y /dashboard dicen «desconectado» y el panel ofrece reconectar.
    await prisma.account.deleteMany({ where: { id: account.id } });
    throw new HttpError(409, "GMAIL_NOT_CONNECTED", "Se perdió el permiso de tu Gmail. Conéctalo de nuevo.");
  }
}

/** Guarda los avisos nuevos y devuelve hasta dónde quedó leído el buzón. */
async function readInbox(gmail: gmail_v1.Gmail, businessId: string, cursor: Date | null): Promise<Date | null> {
  const since = cursor ? cursor.getTime() - 2 * MINUTE_MS : Date.now() - FIRST_SYNC_MS;
  const ids = await listMessages(gmail, `from:(${senders}) after:${Math.floor(since / 1000)}`);
  if (!ids.length) return cursor;
  const known = await prisma.bankNotice.findMany({ where: { businessId, providerId: { in: ids } }, select: { providerId: true } });
  const seen = new Set(known.map((n) => n.providerId));
  // Gmail los da del más nuevo al más viejo; se procesan al revés.
  const pending = ids.filter((id) => !seen.has(id)).reverse();

  let newest = cursor;
  let blocked = false;
  for (let i = 0; i < pending.length; i += PARALLEL) {
    const results = await Promise.all(pending.slice(i, i + PARALLEL).map((id) => readMessage(gmail, businessId, id)));
    for (const { receivedAt, failed } of results) {
      if (failed && (!receivedAt || Date.now() - receivedAt.getTime() < GIVE_UP_MS)) blocked = true;
      else if (receivedAt && (!newest || receivedAt > newest)) newest = receivedAt;
    }
  }
  // Con un correo sin leer el cursor no avanza: la próxima vuelta lo reintenta y salta los ya guardados.
  return blocked ? cursor : newest;
}

async function listMessages(gmail: gmail_v1.Gmail, q: string): Promise<string[]> {
  const ids: string[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data } = await gmail.users.messages.list({ userId: "me", q, maxResults: PAGE_SIZE, pageToken });
    ids.push(...(data.messages ?? []).flatMap((m) => m.id ?? []));
    pageToken = data.nextPageToken ?? undefined;
    if (!pageToken) break;
  }
  return ids;
}

async function readMessage(gmail: gmail_v1.Gmail, businessId: string, id: string): Promise<{ receivedAt: Date | null; failed: boolean }> {
  let receivedAt: Date | null = null;
  try {
    const { data } = await gmail.users.messages.get({ userId: "me", id, format: "full" });
    receivedAt = new Date(Number(data.internalDate));
    const bankKey = bankForSender(header(data, "From"));
    if (bankKey && !isSpoofed(data)) {
      await ingestNotice({ businessId, channel: "EMAIL", providerId: id, bankKey, subject: header(data, "Subject") || null, body: messageText(data), receivedAt });
    }
    return { receivedAt, failed: false };
  } catch (err) {
    if (isUnauthorized(err)) throw err;
    console.error(`[gmail] negocio ${businessId}, correo ${id}: ${errorTag(err)}`);
    return { receivedAt, failed: true };
  }
}
