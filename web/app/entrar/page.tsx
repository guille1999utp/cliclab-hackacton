import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Backdrop } from "@/components/fx/backdrop";
import { BlurText } from "@/components/fx/blur-text";
import { LoginForm } from "@/components/publico/login-form";
import { SessionRedirect } from "@/components/publico/session-redirect";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2 lg:p-4">
      <SessionRedirect />
      <section className="flex flex-col px-5 py-6 sm:px-10 lg:py-5">
        <Link href="/" aria-label="Ir a la portada" className="w-fit">
          <Logo />
        </Link>
        <div className="flex flex-1 items-center py-10">
          <div className="mx-auto w-full max-w-md">
            <LoginForm />
          </div>
        </div>
      </section>
      <aside className="relative hidden overflow-hidden rounded-panel lg:flex lg:items-end lg:p-12">
        <Backdrop angle={190} />
        <p className="relative font-display text-[clamp(3rem,5vw,5.5rem)] leading-[0.92] font-bold tracking-[-0.055em]">
          <BlurText text="Entrega tranquilo. La plata sí entró." delay={200} />
        </p>
      </aside>
    </main>
  );
}
