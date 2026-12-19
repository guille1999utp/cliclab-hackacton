"use client";

import { CheckmarkCircle02Icon, SmartPhone01Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { Skeleton } from "@/components/ui/states";
import { useNow } from "@/lib/hooks";
import { blurStep } from "@/lib/motion";
import { useDevices, usePairingCode } from "@/lib/queries";

/** Código de vinculación. Se cierra solo cuando el celular aparece en la lista. */
export function PairDevice() {
  const [open, setOpen] = useState(false);
  const [known, setKnown] = useState<string[]>([]);
  const code = usePairingCode();
  const { data } = useDevices();

  function start() {
    setKnown(data?.map((d) => d.id) ?? []);
    setOpen(true);
    code.mutate(undefined, { onError: () => setOpen(false) });
  }

  return (
    <>
      <Button onClick={start}>
        <Icon icon={SmartPhone01Icon} /> Conectar un celular
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Conectar un celular" desktop="origin" size="slim">
        {open ? <Pairing known={known} code={code.data} onRenew={() => code.mutate()} renewing={code.isPending} onDone={() => setOpen(false)} /> : null}
      </Modal>
    </>
  );
}

function Pairing({ known, code, onRenew, renewing, onDone }: { known: string[]; code?: { code: string; expiresAt: string }; onRenew: () => void; renewing: boolean; onDone: () => void }) {
  const { data } = useDevices(3000);
  const now = useNow(1000);
  const paired = data?.find((d) => !known.includes(d.id));
  const left = code ? Math.max(0, Math.floor((new Date(code.expiresAt).getTime() - now) / 1000)) : 0;

  const pairedId = paired?.id;
  useEffect(() => {
    if (!pairedId) return;
    const id = setTimeout(onDone, 2200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuenta desde que aparece el celular
  }, [pairedId]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {paired ? (
        <motion.div key="listo" {...blurStep} className="flex flex-col items-center py-8 text-center">
          <span className="grid size-18 place-items-center rounded-[1.5rem] bg-lime">
            <Icon icon={CheckmarkCircle02Icon} draw className="size-9" />
          </span>
          <p className="mt-5 font-display text-2xl leading-tight font-semibold tracking-tight">Listo: {paired.name} quedó conectado</p>
        </motion.div>
      ) : (
        <motion.div key="codigo" {...blurStep} className="pb-2">
          <div className="rounded-panel bg-lime px-5 py-7 text-center">
            {!code || renewing ? (
              <Skeleton className="mx-auto h-14 w-56" />
            ) : left ? (
              <>
                <p aria-label={code.code.split("").join(" ")} className="font-display text-6xl leading-none font-bold tracking-[-0.02em] tabular-nums">
                  {code.code.slice(0, 3)} {code.code.slice(3)}
                </p>
                <p className="mt-3 text-sm tabular-nums">
                  Vence en {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                </p>
              </>
            ) : (
              <>
                <p className="mb-4 font-medium">El código venció</p>
                <Button onClick={onRenew}>Pedir otro código</Button>
              </>
            )}
          </div>
          <ol className="mt-5 grid list-inside list-decimal gap-2 leading-relaxed text-ink-soft marker:font-semibold marker:text-ink">
            <li>Instala la app en el celular. Te la pasamos por WhatsApp.</li>
            <li>Ábrela y escribe este código.</li>
            <li>Dale los dos permisos que pide.</li>
          </ol>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
