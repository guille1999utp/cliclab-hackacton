import type { Metadata } from "next";
import { SuspiciousView } from "@/components/panel/suspicious-view";

export const metadata: Metadata = { title: "Sospechosos" };

export default function Page() {
  return <SuspiciousView />;
}
