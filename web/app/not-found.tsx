import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center">
      <Logo />
      <h1 className="font-display text-4xl font-bold tracking-[-0.04em]">Esa página no existe</h1>
      <ButtonLink href="/">Volver</ButtonLink>
    </main>
  );
}
