"use client";

import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CodeInput } from "@/components/ui/code-input";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { authClient } from "@/lib/auth-client";
import { entryPath, rememberBusiness } from "@/lib/entry";
import { blurStep } from "@/lib/motion";

const RESEND_SECONDS = 30;

const CODE_ERRORS: Record<string, string> = {
  INVALID_OTP: "Ese código no es. Revísalo.",
  OTP_EXPIRED: "El código venció. Pide otro.",
  TOO_MANY_ATTEMPTS: "Demasiados intentos. Pide otro código.",
};

function explain(error: { status?: number; code?: string }) {
  if (error.status === 429) return "Demasiados intentos. Espera un minuto.";
  return CODE_ERRORS[error.code ?? ""] ?? "No pudimos conectarnos. Intenta otra vez.";
}

export function LoginForm() {
  const router = useRouter();
  const client = useQueryClient();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function send() {
    setBusy(true);
    setError(null);
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" });
    setBusy(false);
    if (error) return setError(explain(error));
    setCode("");
    setWait(RESEND_SECONDS);
    setStep("code");
  }

  async function verify(otp: string) {
    setBusy(true);
    setError(null);
    const { error } = await authClient.signIn.emailOtp({ email: email.trim(), otp });
    if (error) {
      setBusy(false);
      setCode("");
      return setError(explain(error));
    }
    // Otra cuenta en el mismo navegador no puede heredar los datos de la anterior.
    client.clear();
    rememberBusiness(false);
    const next = new URLSearchParams(window.location.search).get("volver");
    router.replace(await entryPath(client, next?.startsWith("/") && !next.startsWith("//") ? next : undefined));
  }

  function submitEmail(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Escribe un correo válido.");
    void send();
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "email" ? (
        <motion.form key="email" {...blurStep} onSubmit={submitEmail} noValidate>
          <h1 className="font-display text-4xl leading-[1.02] font-bold tracking-[-0.04em] sm:text-5xl">Entra con tu correo</h1>
          <p className="mt-3 text-ink-soft">Te mandamos un código de 6 dígitos. Si es tu primera vez, creamos tu cuenta ahí mismo.</p>
          <Field
            className="mt-8"
            label="Correo"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            autoFocus
            placeholder="nombre@correo.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            error={error}
          />
          <Button type="submit" size="lg" loading={busy} className="mt-5 w-full">
            Enviar código
          </Button>
        </motion.form>
      ) : (
        <motion.div key="code" {...blurStep}>
          <button type="button" onClick={() => { setStep("email"); setError(null); }} className="group -ml-1 inline-flex h-11 items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors hover:text-ink">
            <Icon icon={ArrowLeft01Icon} /> Cambiar correo
          </button>
          <h1 className="mt-2 font-display text-4xl leading-[1.02] font-bold tracking-[-0.04em] sm:text-5xl">Revisa tu correo</h1>
          <p className="mt-3 text-ink-soft">
            Escribe el código que enviamos a <strong className="font-medium break-all text-ink">{email.trim()}</strong>
          </p>
          <div className="mt-8">
            <CodeInput value={code} onChange={(v) => { setCode(v); setError(null); }} onComplete={verify} invalid={Boolean(error)} disabled={busy} />
          </div>
          <p role="alert" className="mt-3 min-h-5 text-sm font-medium text-danger">{error}</p>
          <Button size="lg" loading={busy} disabled={code.length < 6} onClick={() => verify(code)} className="mt-2 w-full">
            Entrar
          </Button>
          <Button variant="ghost" disabled={wait > 0 || busy} onClick={send} className="mt-2 w-full tabular-nums">
            {wait > 0 ? `Otro código en ${wait} s` : "Enviar otro código"}
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
