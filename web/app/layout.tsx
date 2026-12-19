import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import { APP_NAME } from "@/lib/config";
import { Providers } from "./providers";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${APP_NAME}: ¿sí entró la plata?`, template: `%s · ${APP_NAME}` },
  description: "Manda la foto del comprobante por WhatsApp y te decimos en segundos si la plata entró a tu cuenta.",
};

export const viewport: Viewport = { themeColor: "#f3efeb", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={`${geist.variable} ${bricolage.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
