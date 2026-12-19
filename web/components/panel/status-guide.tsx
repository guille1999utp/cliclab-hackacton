"use client";

import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { ATTEMPT_LOOK, LookBadge, paymentLook } from "@/components/ui/status-badge";

const GUIDES = {
  payments: {
    title: "Estados de un pago",
    rows: [
      { look: paymentLook("VERIFIED", "WHATSAPP"), text: "El banco avisó que la plata entró y el comprobante coincide. Ya puedes entregar." },
      { look: paymentLook("PENDING", "WHATSAPP"), text: "Tenemos el comprobante, pero el banco todavía no avisa. Suele tardar unos minutos. Espera antes de entregar." },
      { look: paymentLook("PENDING", "BANK"), text: "La plata sí entró: el banco avisó. Falta la foto del cliente para saber de qué venta es." },
      { look: paymentLook("NOT_FOUND", "WHATSAPP"), text: "Pasó la espera y el banco nunca avisó. No entregues sin mirar primero la app de tu banco." },
    ],
  },
  suspicious: {
    title: "Por qué es sospechoso",
    rows: [
      { look: ATTEMPT_LOOK.DUPLICATE, text: "Ese comprobante ya se había usado en otro pago. No lo sumamos dos veces." },
      { look: ATTEMPT_LOOK.WRONG_DESTINATION, text: "La transferencia se hizo, pero a una cuenta que no es tuya." },
      { look: ATTEMPT_LOOK.NOT_FOUND, text: "Alguien mandó el comprobante y el banco nunca avisó esa plata." },
    ],
  },
};

/** Explica en palabras simples cada estado que se ve en la pantalla. */
export function StatusGuide({ of }: { of: keyof typeof GUIDES }) {
  const [open, setOpen] = useState(false);
  const { title, rows } = GUIDES[of];
  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)} className="px-4 text-sm">
        <Icon icon={InformationCircleIcon} className="size-4.5" /> Ver estados
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={title} desktop="origin">
        <dl className="divide-y divide-line">
          {rows.map(({ look, text }) => (
            <div key={look.label} className="grid gap-2 py-4 first:pt-1 last:pb-1">
              <dt>
                <LookBadge look={look} />
              </dt>
              <dd className="text-pretty text-ink-soft">{text}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </>
  );
}
