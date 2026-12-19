import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { PageSkeleton, PanelShell } from "@/components/panel/shell";
import { READY_COOKIE } from "@/lib/ready-cookie";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const known = (await cookies()).has(READY_COOKIE);
  return (
    <PanelShell known={known}>
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </PanelShell>
  );
}
