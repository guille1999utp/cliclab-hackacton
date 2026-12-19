import type { Metadata } from "next";
import { NoticesView } from "@/components/panel/notices-view";

export const metadata: Metadata = { title: "Avisos" };

export default function Page() {
  return <NoticesView />;
}
