"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { authClient } from "./auth-client";
import { rememberBusiness } from "./entry";

/** Cierra la sesión, olvida los datos de la cuenta y vuelve a la portada. */
export function useSignOut() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    const failed = await authClient.signOut().then(({ error }) => Boolean(error), () => true);
    if (failed) {
      setBusy(false);
      return toast("No pudimos cerrar la sesión. Intenta otra vez.", "error");
    }
    client.clear();
    rememberBusiness(false);
    window.location.assign("/");
  }

  return { busy, signOut };
}
