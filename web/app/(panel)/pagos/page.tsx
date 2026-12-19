import type { Metadata } from "next";
import { PaymentsView } from "@/components/panel/payments-view";

export const metadata: Metadata = { title: "Pagos" };

export default function Page() {
  return <PaymentsView />;
}
