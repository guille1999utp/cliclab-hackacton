"use client";

import { Logout03Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { useSignOut } from "@/lib/use-sign-out";

/** Salir del registro. Pide confirmar: en el celular sube desde abajo. */
export function LeaveOnboarding({ saved }: { saved: boolean }) {
  const [open, setOpen] = useState(false);
  const { busy, signOut } = useSignOut();
  return (
    <>
      <Button variant="soft" aria-label="Cerrar sesión" onClick={() => setOpen(true)} className="w-11 px-0 sm:w-auto sm:px-4">
        <Icon icon={Logout03Icon} />
        <span className="hidden sm:inline">Cerrar sesión</span>
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="¿Cerrar sesión?"
        desktop="origin"
        size="slim"
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" disabled={busy} onClick={() => setOpen(false)}>
              Seguir aquí
            </Button>
            <Button variant="danger" loading={busy} onClick={signOut}>
              Cerrar sesión
            </Button>
          </div>
        }
      >
        <p className="leading-relaxed text-ink-soft">{saved ? "Tu negocio ya quedó creado. Para volver, entra con el mismo correo." : "Lo que escribiste aquí no se guarda. Para volver, entra con el mismo correo."}</p>
      </Modal>
    </>
  );
}
