import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";
import { GMAIL_SCOPE } from "./config";

// Mismo origen siempre: el rewrite de Next lo lleva al API y la cookie es de primera parte.
export const authClient = createAuthClient({
  baseURL: typeof window === "undefined" ? "http://localhost:3000" : window.location.origin,
  plugins: [emailOTPClient()],
});

/** Abre Google solo para pedir lectura de Gmail. Devuelve un mensaje si no se pudo. */
export async function connectGmail(callbackURL: string): Promise<string | null> {
  const { error } = await authClient.linkSocial({ provider: "google", scopes: [GMAIL_SCOPE], callbackURL, errorCallbackURL: callbackURL });
  if (!error) return null;
  return error.status === 404 ? "Conectar Gmail todavía no está disponible. Puedes hacerlo después en Ajustes." : "No pudimos abrir Google. Intenta otra vez.";
}
