"use client";

import { ArrowLeft01Icon, ArrowRight01Icon, BankIcon, Store01Icon, UserIcon, WhatsappIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { BankPicker, hasPartialDigits, toAccounts, type BankSelection } from "@/components/ui/bank-picker";
import { GmailLogo } from "@/components/brand/gmail-logo";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PhoneInput } from "@/components/ui/phone-input";
import { LoadError } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { ApiError, errorText } from "@/lib/api";
import { connectGmail } from "@/lib/auth-client";
import { botUrl } from "@/lib/config";
import { entryPath, rememberBusiness } from "@/lib/entry";
import { firstName } from "@/lib/format";
import { blurStep } from "@/lib/motion";
import { isMobile, PHONE_ERROR } from "@/lib/phone";
import { useMe, useOnboarding } from "@/lib/queries";
import { OnboardingFrame, OnboardingSkeleton, StepActions, StepBody, stepClass } from "./onboarding-frame";

type StepId = "name" | "business" | "whatsapp" | "banks" | "gmail";
const STEPS: StepId[] = ["name", "business", "whatsapp", "banks", "gmail"];
const ICON: Record<Exclude<StepId, "gmail">, IconSvgElement> = { name: UserIcon, business: Store01Icon, whatsapp: WhatsappIcon, banks: BankIcon };

export function Onboarding() {
  const router = useRouter();
  const client = useQueryClient();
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

  async function finish() {
    setLeaving(true);
    toast(botUrl ? "Listo. Escríbele «hola» al bot para probar." : "Listo. Tu negocio ya está andando.");
    // Con los datos de antes el panel creería que falta el negocio y volvería aquí.
    await client.invalidateQueries({ queryKey: ["me"], refetchType: "none" });
    router.replace(await entryPath(client));
  }

  async function save() {
    try {
      await create.mutateAsync({ ownerName: name.trim(), businessName: business.trim(), whatsapp: phone, accounts: toAccounts(banks) });
      rememberBusiness(true);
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
    if (step === "whatsapp") return isMobile(phone) ? go("banks") : setError(PHONE_ERROR);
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
      body: <PhoneInput big hideLabel autoFocus label="Celular" value={phone} onChange={(v) => { setPhone(v); setError(null); }} error={error} />,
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
    <OnboardingFrame index={index}>
      {me.isError && !unauthorized ? (
        <LoadError onRetry={() => me.refetch()} />
      ) : !ready ? (
        <OnboardingSkeleton />
      ) : (
        <AnimatePresence mode="wait">
          <motion.form key={step} {...blurStep} onSubmit={submit} noValidate className={stepClass}>
            <StepBody>
              <span className="grid size-14 place-items-center max-sm:[@media(max-height:38rem)]:hidden rounded-[1.25rem] bg-ink text-lime">
                {step === "gmail" ? <GmailLogo className="w-7" /> : <Icon icon={ICON[step]} draw className="size-7" strokeWidth={1.6} />}
              </span>
              <h1 className="mt-6 text-pretty font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-[1] font-bold tracking-[-0.045em]">{screen.title}</h1>
              <p className="mt-4 max-w-lg text-lg leading-relaxed text-pretty text-ink/80">{screen.text}</p>
              <div className="mt-8 [&_input]:scroll-mb-36">{screen.body}</div>
            </StepBody>
            {step === "gmail" ? (
              <StepActions className="flex-col sm:mt-4 sm:flex-row">
                <Button size="lg" loading={leaving} onClick={gmail}>
                  <GmailLogo /> Conectar Gmail
                </Button>
                <Button size="lg" variant="ghost" disabled={leaving} onClick={finish}>
                  Lo hago después
                </Button>
              </StepActions>
            ) : (
              <StepActions className="items-center sm:mt-6">
                {index > 0 ? (
                  <Button size="lg" variant="card" aria-label="Volver" onClick={() => go(STEPS[index - 1]!)} className="w-14 px-0">
                    <Icon icon={ArrowLeft01Icon} />
                  </Button>
                ) : null}
                <Button type="submit" size="lg" loading={create.isPending} className="flex-1 sm:flex-none">
                  {step === "banks" ? "Crear mi negocio" : "Continuar"}
                  <Icon icon={ArrowRight01Icon} />
                </Button>
              </StepActions>
            )}
          </motion.form>
        </AnimatePresence>
      )}
    </OnboardingFrame>
  );
}
