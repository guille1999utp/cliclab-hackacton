import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabView } from "@/components/panel/lab-view";
import { DEV_TOOLS } from "@/lib/config";

export const metadata: Metadata = { title: "Laboratorio" };

export default function Page() {
  if (!DEV_TOOLS) notFound();
  return <LabView />;
}
