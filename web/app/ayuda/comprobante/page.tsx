import { Cancel01Icon, Tick02Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ReceiptSample } from "@/components/publico/receipt-sample";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { botUrl } from "@/lib/config";

export const metadata: Metadata = { title: "Cómo mandar el comprobante", description: "Qué tiene que verse en la foto para que podamos confirmar el pago." };

const MUST = ["El visto de que sí se hizo", "El monto", "La fecha y la hora", "El número de comprobante"];
const YES = ["Captura de pantalla del comprobante", "Foto de frente, completa y con luz"];
const NO = ["La pantalla de antes de confirmar", "Fotos movidas, cortadas o de lejos", "La imagen adjunta como documento", "Stickers o GIF"];

export default function ReceiptHelpPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-10">
      <Link href="/" aria-label="Ir a la portada">
        <Logo />
      </Link>
      <div className="mt-10 grid items-center gap-10 md:grid-cols-[1fr_auto] md:gap-16">
        <div>
          <h1 className="font-display text-[clamp(2.5rem,7vw,4.25rem)] leading-[0.96] font-bold tracking-[-0.05em]">Que se vea el comprobante completo</h1>
          <p className="mt-4 max-w-md text-lg text-ink-soft">En la foto tienen que leerse bien estas cuatro cosas:</p>
          <ol className="mt-6 grid gap-3">
            {MUST.map((text, i) => (
              <li key={text} className="flex items-center gap-3 text-lg">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-lime tabular-nums">{i + 1}</span>
                {text}
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-panel bg-violet px-12 py-10">
          <ReceiptSample marked className="mx-auto" />
        </div>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <Checklist title="Así sí" items={YES} icon={Tick02Icon} className="bg-lime" />
        <Checklist title="Así no" items={NO} icon={Cancel01Icon} className="bg-peach" />
      </div>
      {botUrl ? (
        <ButtonLink href={botUrl} size="lg" className="mt-8 w-full sm:w-auto">
          <Icon icon={WhatsappIcon} /> Abrir WhatsApp
        </ButtonLink>
      ) : null}
    </main>
  );
}

function Checklist({ title, items, icon, className }: { title: string; items: string[]; icon: typeof Tick02Icon; className: string }) {
  return (
    <section className={`rounded-panel p-6 sm:p-8 ${className}`}>
      <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
      <ul className="mt-4 grid gap-2.5">
        {items.map((text) => (
          <li key={text} className="flex gap-3">
            <Icon icon={icon} className="mt-0.5" strokeWidth={2.4} />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
