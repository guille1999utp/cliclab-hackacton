"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";

/** Con sesión abierta, la portada y el login sobran: directo al panel. */
export function SessionRedirect() {
  const router = useRouter();
  useEffect(() => {
    void authClient.getSession().then(({ data }) => {
      if (data?.user) router.replace("/inicio");
    });
  }, [router]);
  return null;
}
