import type { Metadata } from "next";
import { Onboarding } from "@/components/publico/onboarding";

export const metadata: Metadata = { title: "Bienvenida" };

export default function WelcomePage() {
  return <Onboarding />;
}
