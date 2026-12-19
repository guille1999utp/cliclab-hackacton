"use client";

import { ArrowLeft01Icon, ArrowRight01Icon, BankIcon, GoogleIcon, Store01Icon, UserIcon, WhatsappIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Backdrop } from "@/components/fx/backdrop";
import { BankPicker, hasPartialDigits, toAccounts, type BankSelection } from "@/components/ui/bank-picker";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { LoadError, Skeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { ApiError, errorText } from "@/lib/api";
import { connectGmail } from "@/lib/auth-client";
import { botUrl } from "@/lib/config";
import { firstName } from "@/lib/format";
import { blurStep } from "@/lib/motion";
import { cleanMobile, isMobile, spaceMobile } from "@/lib/phone";
import { useMe, useOnboarding } from "@/lib/queries";

type StepId = "name" | "business" | "whatsapp" | "banks" | "gmail";
const STEPS: StepId[] = ["name", "business", "whatsapp", "banks", "gmail"];
const ICON: Record<StepId, IconSvgElement> = { name: UserIcon, business: Store01Icon, whatsapp: WhatsappIcon, banks: BankIcon, gmail: GoogleIcon };

export function Onboarding() {
  const router = useRouter();
  const me = useMe();
  const create = useOnboarding();
  const [step, setStep] = useState<StepId>("name");
  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [phone, setPhone] = useState("");
  const [banks, setBanks] = useState<BankSelection>({});
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const index = STEPS.indexOf(step);

  const unauthorized = me.error instanceof ApiError && me.error.status === 401;
  // El último paso ya tiene negocio creado: ahí no se redirige, se termina.
  const alreadyDone = Boolean(me.data?.business) && step === "name";
  useEffect(() => {
    if (unauthorized) router.replace("/entrar");
    else if (alreadyDone) router.replace("/inicio");
  }, [unauthorized, alreadyDone, router]);

  const go = (next: StepId) => {
    setError(null);
    setStep(next);
  };

  function finish() {
    setLeaving(true);
    toast(botUrl ? "Listo. Escríbele «hola» al bot para probar." : "Listo. Tu negocio ya está andando.");
    router.replace("/inicio");
  }

  async function save() {
    try {
      await create.mutateAsync({ ownerName: name.trim(), businessName: business.trim(), whatsapp: phone, accounts: toAccounts(banks) });
      go("gmail");
    } catch (err) {
      if (err instanceof ApiError && err.code === "PHONE_TAKEN") setStep("whatsapp");
      setError(errorText(err));
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (step === "name") return name.trim().length < 2 ? setError("Escribe tu nombre.") : go("business");
    if (step === "business") return business.trim().length < 2 ? setError("Escribe el nombre de tu negocio.") : go("whatsapp");
    if (step === "whatsapp") return isMobile(phone) ? go("banks") : setError("Escribe un celular de 10 dígitos que empiece por 3.");
    if (hasPartialDigits(banks)) return setError("Completa los 4 dígitos o déjalos vacíos.");
    void save();
  }

  async function gmail() {
    setLeaving(true);
    const problem = await connectGmail("/inicio");
    if (!problem) return;
    setLeaving(false);
    setError(problem);
  }

  const ready = me.data && !alreadyDone;

  const screens: Record<StepId, { title: string; text: string; body: ReactNode }> = {
    name: {
      title: "¿Cómo te llamas?",
      text: "Así te saludamos en el panel y en WhatsApp.",
      body: <Field big hideLabel label="Tu nombre" autoFocus autoComplete="name" maxLength={60} placeholder="Marcela Rojas" value={name} onChange={(e) => { setName(e.target.value); setError(null); }} error={error} />,
    },
    business: {
      title: `${firstName(name) || "Listo"}, ¿cómo se llama tu negocio?`,
      text: "Como lo conocen tus clientes.",
      body: <Field big hideLabel label="Nombre del negocio" autoFocus autoComplete="organization" maxLength={60} placeholder="Tienda La Esquina" value={business} onChange={(e) => { setBusiness(e.target.value); setError(null); }} error={error} />,
    },
    whatsapp: {
      title: "¿Desde qué WhatsApp vas a mandar los comprobantes?",
      text: "Solo los números que tú autorices pueden escribirle al bot. Después agregas a tus cajeros.",
      body: <Field big hideLabel label="Celular" prefix="+57" type="tel" inputMode="tel" autoComplete="tel-national" autoFocus placeholder="300 123 4567" value={spaceMobile(phone)} onChange={(e) => { setPhone(cleanMobile(e.target.value)); setError(null); }} error={error} />,
    },
    banks: {
      title: "¿Dónde recibes los pagos?",
      text: "Con esto te avisamos si un comprobante es de una transferencia a otra cuenta. Puedes saltarlo.",
      body: (
        <>
          <BankPicker value={banks} onChange={(v) => { setBanks(v); setError(null); }} />
          <p role="alert" className="mt-3 min-h-5 text-sm font-medium text-danger">{error}</p>
        </>
      ),
    },
    gmail: {
      title: "Conecta el correo donde te avisa el banco",
      text: "Solo leemos los correos de tus bancos para confirmar los pagos. No enviamos ni borramos nada, y lo desconectas cuando quieras.",
      body: <p role="alert" className="min-h-5 text-sm font-medium text-danger">{error}</p>,
    },
  };
  const screen = screens[step];

  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <Backdrop tone="soft" angle={40 + index * 55} className="-z-10" />
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-6 px-5 pt-5 sm:px-8 sm:pt-7">
        <Logo />
        <ol aria-label={`Paso ${index + 1} de ${STEPS.length}`} className="flex gap-1.5">
          {STEPS.map((id, i) => (
            <li key={id} className="h-1.5 w-6 overflow-hidden rounded-full bg-ink/15 sm:w-10">
              <motion.span initial={false} animate={{ scaleX: i <= index ? 1 : 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="block h-full origin-left rounded-full bg-ink" />
            </li>
          ))}
        </ol>
      </header>

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-10 sm:px-8">
        {me.isError && !unauthorized ? (
          <LoadError onRetry={() => me.refetch()} />
        ) : !ready ? (
          <div className="grid gap-5">
            <Skeleton className="size-14 rounded-[1.25rem]" />
            <Skeleton className="h-14 w-4/5" />
            <Skeleton className="h-6 w-3/5" />
            <Skeleton className="h-16 rounded-[1.25rem]" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.form key={step} {...blurStep} onSubmit={submit} noValidate>
              <span className="grid size-14 place-items-center rounded-[1.25rem] bg-ink text-lime">
                <Icon icon={ICON[step]} draw className="size-7" strokeWidth={1.6} />
              </span>
              <h1 className="mt-6 font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-[1] font-bold tracking-[-0.045em]">{screen.title}</h1>
              <p className="mt-4 max-w-lg text-lg leading-relaxed text-pretty text-ink/80">{screen.text}</p>
              <div className="mt-8">{screen.body}</div>
              {step === "gmail" ? (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button size="lg" loading={leaving} onClick={gmail}>
                    <Icon icon={GoogleIcon} /> Conectar Gmail
                  </Button>
                  <Button size="lg" variant="ghost" disabled={leaving} onClick={finish}>
                    Lo hago después
                  </Button>
                </div>
              ) : (
                <div className="mt-6 flex items-center gap-2">
                  {index > 0 ? (
                    <Button size="lg" variant="soft" aria-label="Volver" onClick={() => go(STEPS[index - 1]!)} className="w-14 px-0">
                      <Icon icon={ArrowLeft01Icon} />
                    </Button>
                  ) : null}
                  <Button type="submit" size="lg" loading={create.isPending} className="flex-1 sm:flex-none">
                    {step === "banks" ? "Crear mi negocio" : "Continuar"}
                    <Icon icon={ArrowRight01Icon} />
                  </Button>
                </div>
              )}
            </motion.form>
          </AnimatePresence>
        )}
      </div>
    </main>
  );
}
