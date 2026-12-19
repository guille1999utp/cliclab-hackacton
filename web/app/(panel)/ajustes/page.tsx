import type { Metadata } from "next";
import { SettingsView } from "@/components/panel/settings-view";

export const metadata: Metadata = { title: "Ajustes" };

export default function Page() {
  return <SettingsView />;
}
