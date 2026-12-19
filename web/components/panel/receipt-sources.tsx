"use client";

import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal/modal";

export type Source = "camera" | "photos" | "file";

const OPTIONS: { source: Source; title: string; text: string; art: ReactNode }[] = [
  { source: "camera", title: "Tomar una foto", text: "Apunta al comprobante", art: <CameraArt /> },
  { source: "photos", title: "Elegir de mis fotos", text: "Una captura que ya tienes", art: <PhotoArt /> },
  { source: "file", title: "Subir un archivo", text: "PDF o imagen", art: <FileArt /> },
];

/** En el celular: de dónde sale el comprobante. */
export function ReceiptSources({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (open: boolean) => void; onPick: (source: Source) => void }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Subir un comprobante" elevated>
      <ul className="grid gap-2.5 pt-1 pb-2">
        {OPTIONS.map((option, i) => (
          <motion.li key={option.source} initial={{ opacity: 0, y: 22, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ type: "spring", stiffness: 260, damping: 26, delay: 0.1 + i * 0.07 }}>
            <button type="button" onClick={() => onPick(option.source)} className="group flex h-27 w-full items-center gap-4 overflow-hidden rounded-3xl bg-ink/5 pr-5 pl-4 text-left transition-[background-color,transform] duration-200 active:scale-[0.98] active:bg-ink/9">
              <span className="h-full w-22 shrink-0 origin-bottom translate-y-2.5 transition-transform duration-500 ease-out-expo group-hover:translate-y-1 group-active:translate-y-0 group-active:-rotate-3">{option.art}</span>
              <span className="min-w-0">
                <span className="block text-lg leading-snug font-semibold">{option.title}</span>
                <span className="mt-0.5 block text-ink-soft">{option.text}</span>
              </span>
            </button>
          </motion.li>
        ))}
      </ul>
    </Modal>
  );
}

const art = "size-full overflow-visible drop-shadow-[0_6px_10px_rgb(40_30_70/0.18)]";

function CameraArt() {
  const id = useId();
  return (
    <svg viewBox="0 0 88 108" aria-hidden className={art}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#6f5ff0" /><stop offset="1" stopColor="#4231bd" /></linearGradient>
        <radialGradient id={`${id}l`} cx="0.36" cy="0.3" r="0.8"><stop stopColor="#8f86e8" /><stop offset="0.45" stopColor="#2b2460" /><stop offset="1" stopColor="#15122e" /></radialGradient>
      </defs>
      <g transform="rotate(-6 44 62)">
        <path d="M27 34c1-4 3-6 7-6h20c4 0 6 2 7 6l1 5H26z" fill="#3a2aa8" />
        <rect x="4" y="36" width="80" height="54" rx="15" fill={`url(#${id}b)`} />
        <rect x="4" y="52" width="80" height="20" fill="#3a2aa8" opacity="0.45" />
        <rect x="11" y="42" width="13" height="7" rx="3.5" fill="#e0ff98" />
        <circle cx="73" cy="46" r="3.5" fill="#ffddc4" />
        <circle cx="44" cy="63" r="22" fill="#f3efeb" />
        <circle cx="44" cy="63" r="16.5" fill={`url(#${id}l)`} />
        <ellipse cx="38" cy="56" rx="5" ry="3.6" fill="#fff" opacity="0.85" transform="rotate(-35 38 56)" />
        <circle cx="51" cy="70" r="2.2" fill="#e0ff98" opacity="0.9" />
      </g>
    </svg>
  );
}

function PhotoArt() {
  const id = useId();
  return (
    <svg viewBox="0 0 88 108" aria-hidden className={art}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#bfb8ff" /><stop offset="1" stopColor="#ffddc4" /></linearGradient>
        <clipPath id={`${id}c`}><rect x="14" y="33" width="60" height="50" rx="9" /></clipPath>
      </defs>
      <rect x="12" y="22" width="68" height="66" rx="13" fill="#ddd5ff" transform="rotate(9 46 55)" />
      <g transform="rotate(-5 44 58)">
        <rect x="7" y="26" width="74" height="68" rx="14" fill="#fff" />
        <g clipPath={`url(#${id}c)`}>
          <rect x="14" y="33" width="60" height="50" fill={`url(#${id}s)`} />
          <circle cx="56" cy="50" r="8.5" fill="#e0ff98" />
          <path d="M6 86 32 54q4-5 8 0l28 34z" fill="#4f3dd6" />
          <path d="m40 88 17-20q4-4 8 0l18 20z" fill="#35279f" />
        </g>
      </g>
    </svg>
  );
}

function FileArt() {
  return (
    <svg viewBox="0 0 88 108" aria-hidden className={art}>
      <g transform="rotate(4 44 64)">
        <path d="M14 30a12 12 0 0 1 12-12h30l20 20v76H14z" fill="#fff" />
        <path d="M56 18v12a8 8 0 0 0 8 8h12z" fill="#c9f06a" />
        <rect x="25" y="50" width="38" height="7" rx="3.5" fill="#4f3dd6" />
        <rect x="25" y="64" width="28" height="7" rx="3.5" fill="#9c93e8" />
        <rect x="25" y="78" width="33" height="7" rx="3.5" fill="#ddd5ff" />
      </g>
    </svg>
  );
}
