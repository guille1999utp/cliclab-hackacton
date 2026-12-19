import type { QueryClient } from "@tanstack/react-query";
import { meQuery } from "./queries";
import { READY_COOKIE } from "./ready-cookie";

/**
 * Recuerda en este navegador si la cuenta ya tiene negocio. El servidor lo lee
 * para saber qué esqueleto pintar; no da acceso a nada, eso lo decide el API.
 */
export function rememberBusiness(ready: boolean) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${READY_COOKIE}=1; path=/; samesite=lax; max-age=${ready ? 31_536_000 : 0}${secure}`;
}

/** A dónde va quien acaba de entrar: al registro si le falta, o al panel. */
export async function entryPath(client: QueryClient, next = "/inicio") {
  try {
    const me = await client.fetchQuery(meQuery);
    rememberBusiness(Boolean(me.business));
    return me.business ? next : "/bienvenida";
  } catch {
    return next;
  }
}
