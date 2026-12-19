import { Suspense, type ReactNode } from "react";
import { PageSkeleton, PanelShell } from "@/components/panel/shell";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <PanelShell>
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </PanelShell>
  );
}
