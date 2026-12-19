"use client";

import { ArrowUp02Icon, Cancel01Icon, File01Icon, PlusSignIcon, StopIcon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ReceiptSources, type Source } from "@/components/panel/receipt-sources";
import { ACCEPT } from "@/components/panel/upload-receipt";
import { Icon } from "@/components/ui/icon";
import { useMediaQuery } from "@/lib/hooks";
import type { Assistant } from "./use-assistant";

const MAX_HEIGHT = 168;

/** Crece con el texto. Enter envía y Shift+Enter baja de línea; en el celular, Enter baja de línea. */
export function Composer({ chat, value, onChange, onSend }: { chat: Assistant; value: string; onChange: (value: string) => void; onSend: () => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const inputs = { camera: useRef<HTMLInputElement>(null), photos: useRef<HTMLInputElement>(null), file: useRef<HTMLInputElement>(null) };
  const phone = useMediaQuery("(max-width: 1023px)");
  const [choosing, setChoosing] = useState(false);
  const { files, busy, reading } = chat;
  const ready = !busy && Boolean(value.trim() || files.length);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [value]);
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) box.current?.focus();
  }, []);

  function pick(source: Source) {
    setChoosing(false);
    inputs[source].current?.click();
  }

  return (
    <form
      data-tour="preguntar"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSend();
      }}
      className="rounded-3xl bg-card p-2 shadow-float transition-shadow focus-within:shadow-raised"
    >
      <AnimatePresence initial={false}>
        {files.length ? (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} className="flex gap-2 overflow-x-auto overflow-y-hidden">
            {files.map((f) => (
              <li key={f.id} className="relative mt-1 mb-2 ml-1 size-18 shrink-0 overflow-hidden rounded-2xl bg-ink/6">
                {f.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.url} alt={f.file.name} className="size-full object-cover object-top" />
                ) : (
                  <span className="grid size-full place-items-center text-ink-soft"><Icon icon={File01Icon} /></span>
                )}
                {reading ? (
                  <span aria-hidden className="absolute inset-x-0 top-0 h-1/3 animate-scan bg-linear-to-b from-transparent to-lime/70" />
                ) : (
                  <button type="button" onClick={() => chat.detach(f.id)} aria-label={`Quitar ${f.file.name}`} className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-ink/75 text-white">
                    <Icon icon={Cancel01Icon} className="size-3.5" strokeWidth={2.4} />
                  </button>
                )}
              </li>
            ))}
          </motion.ul>
        ) : null}
      </AnimatePresence>
      <div className="flex items-end gap-1.5">
        {(Object.keys(ACCEPT) as Source[]).map((source) => (
          <input
            key={source}
            ref={inputs[source]}
            data-source={source}
            type="file"
            accept={ACCEPT[source]}
            capture={source === "camera" ? "environment" : undefined}
            multiple={source !== "camera"}
            hidden
            onChange={(e) => {
              const picked = [...(e.target.files ?? [])];
              e.target.value = "";
              if (picked.length) chat.attach(picked);
            }}
          />
        ))}
        <button type="button" data-tour="adjuntar" disabled={busy} onClick={() => (phone ? setChoosing(true) : pick("file"))} aria-label="Adjuntar un comprobante" title="Adjuntar un comprobante" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink/6 transition-colors hover:bg-ink/10 disabled:opacity-45">
          <Icon icon={PlusSignIcon} />
        </button>
        <textarea
          ref={box}
          rows={1}
          value={value}
          maxLength={4000}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || phone) return;
            e.preventDefault();
            if (ready) onSend();
          }}
          aria-label="Escríbele al asistente"
          placeholder={reading ? "Leyendo el comprobante…" : files.length ? "Agrega un mensaje si quieres" : "Pregunta o pide algo"}
          className="min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base leading-6 outline-none placeholder:text-ink-soft focus-visible:outline-none"
        />
        {chat.status === "submitted" || chat.status === "streaming" ? (
          <button type="button" onClick={() => void chat.stop()} aria-label="Detener" title="Detener" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink text-white transition-transform active:scale-95">
            <Icon icon={StopIcon} className="size-4.5" />
          </button>
        ) : (
          <button type="submit" disabled={!ready} aria-label="Enviar" title="Enviar" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink text-white transition-[background-color,transform,opacity] active:scale-95 disabled:opacity-25">
            <Icon icon={ArrowUp02Icon} strokeWidth={2.2} />
          </button>
        )}
      </div>
      <ReceiptSources open={choosing} onOpenChange={setChoosing} onPick={pick} />
    </form>
  );
}
