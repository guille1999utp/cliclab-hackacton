"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { entryPath } from "@/lib/entry";

/** Con sesión abierta, la portada y el login sobran: directo al panel, o al registro si falta. */
export function SessionRedirect() {
  const router = useRouter();
  const client = useQueryClient();
  useEffect(() => {
    void authClient.getSession().then(async ({ data }) => {
      if (data?.user) router.replace(await entryPath(client));
    });
  }, [router, client]);
  return null;
}
