import { Mail01Icon, SmartPhone01Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Backdrop } from "@/components/fx/backdrop";
import { BlurText } from "@/components/fx/blur-text";
import { SessionRedirect } from "@/components/publico/session-redirect";
import { VerdictDemo } from "@/components/publico/verdict-demo";
import { buttonClass, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { OpenBot } from "@/components/ui/open-bot";
import { APP_NAME } from "@/lib/config";

export default function HomePage() {
  return (
    <div className="bg-paper">
      <SessionRedirect />
      <section className="relative isolate flex min-h-dvh flex-col overflow-hidden">
        <Backdrop className="-z-10" />
        <header className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
          <Logo animated />
          <ButtonLink href="/entrar">Entrar</ButtonLink>
        </header>
        <div className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-5 pt-6 pb-16 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:pb-24">
          <div className="max-w-2xl">
            <h1 className="font-display text-[clamp(3.25rem,9vw,7rem)] leading-[0.92] font-bold tracking-[-0.055em]">
              <BlurText text="¿Sí entró la plata?" />
            </h1>
            <p className="mt-6 max-w-md animate-rise text-lg leading-relaxed text-pretty [animation-delay:380ms] sm:text-xl">
              Tus clientes te muestran el comprobante. Nosotros le preguntamos al banco y te decimos si puedes entregar.
            </p>
            <div className="mt-8 flex animate-rise flex-wrap gap-3 [animation-delay:500ms]">
              <ButtonLink href="/entrar" size="lg">
                Empezar
              </ButtonLink>
              <OpenBot className={buttonClass("card", "lg")} />
            </div>
          </div>
          <VerdictDemo />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="max-w-xl font-display text-4xl leading-[1.02] font-bold tracking-[-0.04em] sm:text-5xl">De la foto a la respuesta, sin salir de WhatsApp</h2>
        <div className="mt-10 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <article className="group flex min-h-72 flex-col justify-between rounded-panel bg-indigo p-7 text-paper sm:p-10 lg:row-span-2">
            <Icon icon={WhatsappIcon} className="size-12 text-lime" strokeWidth={1.5} />
            <div>
              <h3 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Tu cajero manda la foto</h3>
              <p className="mt-3 max-w-md text-lg leading-relaxed text-paper/85">Al mismo chat de siempre. No instala nada ni ve tu cuenta del banco: solo recibe el veredicto.</p>
            </div>
          </article>
          <article className="group rounded-panel bg-lime p-7 sm:p-8">
            <div className="flex gap-3">
              <Icon icon={Mail01Icon} className="size-8" strokeWidth={1.6} />
              <Icon icon={SmartPhone01Icon} className="size-8" strokeWidth={1.6} />
            </div>
            <h3 className="mt-8 font-display text-2xl font-semibold tracking-tight">Leemos el aviso del banco</h3>
            <p className="mt-2 leading-relaxed">El correo, el SMS o la notificación que ya te llega cuando te consignan.</p>
          </article>
          <article className="rounded-panel bg-card p-7 sm:p-8">
            <h3 className="font-display text-2xl font-semibold tracking-tight">Si lo mandan dos veces, te avisamos</h3>
            <p className="mt-2 leading-relaxed text-ink-soft">Un comprobante repetido o de otra cuenta queda señalado, con la hora del pago original.</p>
          </article>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-8 text-sm text-ink-soft sm:px-8">
        <span>{APP_NAME}, hecho en Colombia.</span>
        <Link href="/ayuda/comprobante" className="font-medium text-ink underline-offset-4 hover:underline">
          Cómo mandar un comprobante
        </Link>
      </footer>
    </div>
  );
}
