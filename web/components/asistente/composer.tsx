"use client";

import { ArrowUp02Icon, Cancel01Icon, File01Icon, Mic01Icon, PlusSignIcon, StopIcon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ReceiptSources, type Source } from "@/components/panel/receipt-sources";
import { cn } from "@/lib/cn";
import { ACCEPT } from "@/components/panel/upload-receipt";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { api, errorText } from "@/lib/api";
import { useMediaQuery } from "@/lib/hooks";
import type { Assistant } from "./use-assistant";
import { useRecorder, type RecorderError } from "./use-recorder";
import { VoiceBar } from "./voice-bar";

const MAX_HEIGHT = 168;

const MIC_ERROR: Record<RecorderError, string> = {
  denied: "Dale permiso al micrófono en tu navegador para dictar.",
  missing: "No encontramos un micrófono en este equipo.",
  busy: "Otra app está usando el micrófono. Ciérrala e intenta otra vez.",
  silent: "No se oyó nada. Sube el volumen de tu micrófono o elige otro en el navegador.",
};

/** Crece con el texto. Enter envía y Shift+Enter baja de línea; en el celular, Enter baja de línea. */
export function Composer({ chat, value, onChange, onSend }: { chat: Assistant; value: string; onChange: (value: string) => void; onSend: (value?: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const inputs = { camera: useRef<HTMLInputElement>(null), photos: useRef<HTMLInputElement>(null), file: useRef<HTMLInputElement>(null) };
  const phone = useMediaQuery("(max-width: 1023px)");
  const [choosing, setChoosing] = useState(false);
  const mic = useRecorder();
  const [working, setWorking] = useState<"text" | "send" | null>(null);
  /** Cambia al descartar: lo que se estaba pasando a texto ya no se usa. */
  const take = useRef(0);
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

  async function dictate() {
    const problem = await mic.start();
    if (problem) toast(MIC_ERROR[problem], "error");
  }
  function discard() {
    take.current++;
    setWorking(null);
    mic.cancel();
  }
  async function transcribe(then: "text" | "send") {
    if (working) return;
    const mine = ++take.current;
    setWorking(then);
    try {
      const audio = await mic.finish();
      if (mine !== take.current) return;
      if (audio === "silent") return toast(MIC_ERROR.silent, "error");
      const { text } = await api.upload<{ text: string }>("/assistant/transcribe", audio);
      if (mine !== take.current) return;
      const full = [value.trim(), text].filter(Boolean).join(" ");
      if (then === "send") onSend(full);
      else {
        onChange(full);
        requestAnimationFrame(() => box.current?.focus());
      }
    } catch (err) {
      if (mine === take.current) toast(errorText(err), "error");
    } finally {
      if (mine === take.current) setWorking(null);
    }
  }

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
      {mic.recording || working ? <VoiceBar level={mic.level} mute={mic.mute} working={working} onCancel={discard} onText={() => void transcribe("text")} onSend={() => void transcribe("send")} /> : null}
      <div className={cn("flex items-end gap-1.5", (mic.recording || working) && "hidden")}>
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
        {value.trim() && phone ? null : (
          <button type="button" data-tour="dictar" disabled={busy} onClick={() => void dictate()} aria-label="Dictar con la voz" title="Dictar con la voz" className="grid size-11 shrink-0 place-items-center rounded-2xl transition-colors hover:bg-ink/6 disabled:opacity-35">
            <Icon icon={Mic01Icon} />
          </button>
        )}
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
