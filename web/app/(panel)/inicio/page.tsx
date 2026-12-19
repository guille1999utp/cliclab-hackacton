import type { Metadata } from "next";
import { DashboardView } from "@/components/panel/dashboard-view";

export const metadata: Metadata = { title: "Inicio" };

export default function DashboardPage() {
  return <DashboardView />;
}
