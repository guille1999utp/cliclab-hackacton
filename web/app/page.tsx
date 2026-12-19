import { ArrowRight02Icon, Copy01Icon, SquareLock02Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Backdrop } from "@/components/fx/backdrop";
import { BlurText } from "@/components/fx/blur-text";
import { PageScrollbar } from "@/components/fx/page-scrollbar";
import { SmoothScroll } from "@/components/fx/smooth-scroll";
import { BotPhone } from "@/components/publico/bot-phone";
import { PaymentTrail } from "@/components/publico/payment-trail";
import { PanelPreview } from "@/components/publico/panel-preview";
import { ReceiptSample } from "@/components/publico/receipt-sample";
import { SessionRedirect } from "@/components/publico/session-redirect";
import { buttonClass, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { OpenBot } from "@/components/ui/open-bot";
import { APP_NAME } from "@/lib/config";

const H2 = "font-display text-[clamp(2.5rem,6vw,5rem)] leading-[0.96] font-bold tracking-[-0.05em]";

export default function HomePage() {
  return (
    <div className="bg-paper">
      <SessionRedirect />
      <SmoothScroll />
      <PageScrollbar />
      <header className="pointer-events-none sticky top-0 z-30 h-0">
        <div className="px-3 pt-3 sm:pt-4">
          <div className="glass pointer-events-auto mx-auto flex h-15 items-center justify-between gap-5 rounded-[1.5rem] pr-2 pl-4 backdrop-blur-lg backdrop-saturate-[1.8] md:w-fit lg:gap-8">
            <Logo animated />
            <nav aria-label="Esta página" className="hidden items-center text-[0.95rem] font-medium md:flex">
              <a href="#como-funciona" className="rounded-xl px-3.5 py-2.5 transition-colors duration-200 hover:bg-card/60">Cómo funciona</a>
              <a href="#panel" className="rounded-xl px-3.5 py-2.5 transition-colors duration-200 hover:bg-card/60">El panel</a>
              <a href="#seguridad" className="rounded-xl px-3.5 py-2.5 transition-colors duration-200 hover:bg-card/60">Seguridad</a>
            </nav>
            <ButtonLink href="/entrar">Entrar</ButtonLink>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-x-clip">
        {/* Pasa del borde de la pantalla y se apaga detrás de la sección que sigue. */}
        <Backdrop className="-bottom-56 -z-10 [mask-image:linear-gradient(to_bottom,black_calc(100%-17rem),transparent)]" />
        <div className="mx-auto grid max-w-[120rem] gap-x-10 gap-y-12 px-5 pt-28 sm:px-8 lg:h-[clamp(40rem,100dvh,76rem)] lg:grid-cols-[minmax(0,1fr)_24rem] lg:px-[5vw] lg:pt-24 xl:grid-cols-[minmax(0,1fr)_28rem] 2xl:grid-cols-[minmax(0,1fr)_31rem]">
          <div className="self-center lg:pb-24">
            <h1 className="font-display text-[clamp(4.5rem,min(12vw,25svh),14rem)] leading-[0.86] font-bold tracking-[-0.06em]">
              <span className="block whitespace-nowrap">
                <BlurText text="¿Sí entró" className="text-indigo" />
              </span>
              <span className="block whitespace-nowrap">
                <BlurText text="la plata?" delay={160} />
              </span>
            </h1>
            <p className="mt-7 max-w-md animate-rise text-lg leading-relaxed text-pretty [animation-delay:380ms] sm:text-xl">
              Mándale el comprobante al bot. Le preguntamos a tu banco y te decimos si puedes entregar.
            </p>
            <div className="mt-8 flex animate-rise flex-wrap gap-3 [animation-delay:500ms]">
              <ButtonLink href="/entrar" size="lg" className="pr-2.5 pl-5 sm:pl-7">
                Empezar
                <span className="ml-2 grid size-9 place-items-center rounded-xl bg-lime text-ink transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5">
                  <Icon icon={ArrowRight02Icon} />
                </span>
              </ButtonLink>
              <OpenBot className={buttonClass("card", "lg", "px-5 sm:px-7")} />
            </div>
          </div>
          <BotPhone className="h-[44rem] max-w-[26rem] lg:mt-6 lg:h-auto lg:min-h-0 lg:max-w-none" />
        </div>
      </section>

      <PaymentTrail id="como-funciona" />

      <section id="panel" className="scroll-mt-20 px-3 pt-28 sm:px-6 lg:pt-40">
        <div className="mx-auto max-w-[88rem] rounded-[2.5rem] bg-[linear-gradient(to_bottom,var(--color-lilac),var(--color-peach)_55%,var(--color-paper))] px-3 pt-16 sm:px-10 lg:pt-24">
          <div className="px-3 pb-12 lg:pb-16">
            <h2 className={`${H2} max-w-3xl`}>Mira tu caja llenarse en vivo</h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed">Cada pago con su banco, su hora y su veredicto. Desde la casa o desde el mostrador.</p>
          </div>
          <PanelPreview />
        </div>
      </section>

      <section id="seguridad" className="mx-auto max-w-[88rem] scroll-mt-20 px-3 pt-28 sm:px-6 lg:pt-40">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <article className="relative isolate min-h-[30rem] overflow-hidden rounded-[2.25rem] bg-peach p-7 sm:p-12">
            <Icon icon={Copy01Icon} className="size-10" strokeWidth={1.6} />
            <h3 className="mt-6 max-w-sm font-display text-4xl leading-none font-bold tracking-[-0.04em] sm:text-5xl">El mismo comprobante no pasa dos veces</h3>
            <p className="mt-4 max-w-xs text-lg leading-relaxed">Te mostramos cuándo lo mandaron la primera vez.</p>
            <div aria-hidden className="mt-10 sm:absolute sm:-right-4 sm:-bottom-16 sm:mt-0">
              <div className="relative mx-auto -mb-40 w-72 sm:mb-0">
                <ReceiptSample className="absolute inset-0 -translate-x-10 rotate-[-9deg] opacity-60 sm:-translate-x-24" />
                <ReceiptSample className="relative rotate-[5deg]" />
              </div>
            </div>
          </article>
          <article className="flex min-h-80 flex-col justify-between rounded-[2.25rem] bg-card p-7 sm:p-12">
            <Icon icon={SquareLock02Icon} className="size-10" strokeWidth={1.6} />
            <div>
              <h3 className="font-display text-4xl leading-none font-bold tracking-[-0.04em]">Nunca pedimos la clave de tu banco</h3>
              <p className="mt-4 text-lg leading-relaxed text-ink-soft">Solo leemos los avisos que el banco ya te manda. No podemos mover tu plata.</p>
            </div>
          </article>
        </div>
      </section>

      <section className="relative isolate mt-28 overflow-hidden lg:mt-40">
        <Backdrop angle={135} className="-z-10 [mask-image:linear-gradient(to_top,black_55%,transparent)]" />
        <div className="mx-auto flex max-w-5xl flex-col items-center px-5 py-28 text-center lg:py-40">
          <h2 className="font-display text-[clamp(3rem,8.5vw,7.5rem)] leading-[0.9] font-bold tracking-[-0.055em]">Entrega cuando la plata entre</h2>
          <ButtonLink href="/entrar" size="lg" className="mt-10">
            Empezar
          </ButtonLink>
        </div>
        <footer className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-4 px-5 pb-8 text-sm sm:px-8">
          <span>{APP_NAME}, hecho en Colombia.</span>
          <Link href="/ayuda/comprobante" className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline">
            Cómo mandar un comprobante
          </Link>
        </footer>
      </section>
    </div>
  );
}
