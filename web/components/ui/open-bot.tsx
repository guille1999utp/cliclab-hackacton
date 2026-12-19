"use client";

import { Copy01Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import { useState, type MouseEvent, type ReactNode } from "react";
import { BOT_PHONE, botUrl } from "@/lib/config";
import { formatPhone } from "@/lib/phone";
import { buttonClass } from "./button";
import { Icon } from "./icon";
import { Modal } from "./modal/modal";
import { Qr } from "./qr";
import { toast } from "./toast";

/** Con el dedo, WhatsApp está en este mismo aparato. */
const TOUCH = "(hover: none) and (pointer: coarse)";

/**
 * Abre el chat del bot. Es un enlace de verdad: en el celular va derecho a
 * WhatsApp; en un computador muestra un QR para abrirlo desde el celular.
 */
export function OpenBot({ className = buttonClass(), children }: { className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!botUrl) return null;

  function onClick(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || window.matchMedia(TOUCH).matches) return;
    e.preventDefault();
    setOpen(true);
  }

  const phone = formatPhone(BOT_PHONE);
  return (
    <>
      <a href={botUrl} target="_blank" rel="noreferrer" onClick={onClick} className={className}>
        {children ?? (
          <>
            <Icon icon={WhatsappIcon} /> Abrir WhatsApp
          </>
        )}
      </a>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Abre el bot en tu celular"
        description="Apunta la cámara a este código y se abre el chat."
        desktop="origin"
        size="slim"
        footer={
          <a href={botUrl} target="_blank" rel="noreferrer" className={buttonClass("soft", "md", "w-full")}>
            Abrir en este computador
          </a>
        }
      >
        <div className="rounded-panel bg-lime p-4">
          <Qr text={botUrl} label={`Código QR para escribirle al bot, ${phone}`} className="w-full rounded-[1.25rem] bg-card p-6" />
        </div>
        <button type="button" onClick={() => navigator.clipboard.writeText(`+${BOT_PHONE}`).then(() => toast("Número copiado"))} aria-label={`Copiar el número ${phone}`} className="group mx-auto mt-3 flex min-h-11 items-center gap-2 px-3 font-medium tabular-nums">
          {phone}
          <Icon icon={Copy01Icon} className="size-4 text-ink-soft group-hover:text-ink" />
        </button>
        <p className="pb-1 text-center text-sm leading-relaxed text-ink-soft">El bot responde a los números que el dueño del negocio autorizó.</p>
      </Modal>
    </>
  );
}
