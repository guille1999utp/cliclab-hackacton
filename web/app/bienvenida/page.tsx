import type { Metadata, Viewport } from "next";
import { Onboarding } from "@/components/publico/onboarding";

export const metadata: Metadata = { title: "Bienvenida" };
// En Android el teclado encoge la página: «Continuar» queda encima y no tapado.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function WelcomePage() {
  return <Onboarding />;
}
