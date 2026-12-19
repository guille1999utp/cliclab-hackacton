"use client";

import { Tick02Icon, VolumeHighIcon, VolumeOffIcon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { Switch } from "@/components/ui/switch";
import { Tabs } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { pickVoice, previewSound, setSound, useSound, useSoundStatus, useVoices, type SoundSettings } from "@/lib/voice/sound";

const RATES = [
  { value: "0.85", label: "Lenta" },
  { value: "1", label: "Normal" },
  { value: "1.2", label: "Rápida" },
];

/** Enciende el sonido con un toque y abre sus ajustes. */
export function SoundButton() {
  const [open, setOpen] = useState(false);
  const { on } = useSound();
  const status = useSoundStatus();
  const label = !on ? "Activar sonido" : status === "blocked" ? "Toca para oír" : "Sonido activo";

  function press() {
    setOpen(true);
    if (on) return;
    setSound({ on: true });
    previewSound();
  }

  return (
    <>
      <Button data-tour="sonido" variant="soft" onClick={press} aria-label={label} title={label} className="relative w-11 px-0 sm:w-auto sm:px-4">
        {status === "speaking" ? <Bars /> : <Icon icon={on ? VolumeHighIcon : VolumeOffIcon} />}
        <span className="hidden sm:inline">{label}</span>
        {status === "blocked" ? <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-danger ring-2 ring-paper" /> : null}
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Sonido de pagos" desktop="origin" size="default">
        <SoundSettingsForm />
      </Modal>
    </>
  );
}

const Bars = () => (
  <span aria-hidden className="flex size-5 items-center justify-center gap-[3px]">
    {[0, 1, 2].map((i) => (
      <span key={i} style={{ animationDelay: `${i * -0.22}s` }} className="h-4 w-[3px] animate-speak rounded-full bg-current" />
    ))}
  </span>
);

function SoundSettingsForm() {
  const sound = useSound();
  const voices = useVoices();
  const voice = pickVoice(sound.voice, voices);

  /** Cada cambio se oye en el momento. */
  const change = (patch: Partial<SoundSettings>, withChime = false) => {
    setSound(patch);
    if (sound.on) previewSound(withChime);
  };

  return (
    <div className="grid gap-6 pb-2">
      <Row title="Decir cada pago en voz alta" text="Suena apenas entra la plata, en cualquier pantalla del panel.">
        <Switch
          checked={sound.on}
          label="Decir cada pago en voz alta"
          onChange={(on) => {
            setSound({ on });
            if (on) previewSound();
          }}
        />
      </Row>

      <fieldset disabled={!sound.on} className={cn("grid min-w-0 gap-6 transition-opacity", !sound.on && "opacity-45")}>
        <div className="grid gap-2">
          <p id="voces" className="text-sm font-medium">
            Voz
          </p>
          {voices.length ? (
            <div role="radiogroup" aria-labelledby="voces" className="grid max-h-64 gap-1 overflow-y-auto rounded-2xl bg-ink/5 p-1.5">
              {voices.map((v) => {
                const active = v === voice;
                return (
                  <label key={v.voiceURI} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-indigo", active ? "bg-card shadow-sm" : "hover:bg-ink/5")}>
                    <input type="radio" name="voz" checked={active} onChange={() => change({ voice: v.voiceURI })} className="sr-only" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{voiceName(v)}</span>
                      <span className="block truncate text-sm text-ink-soft">{voiceRegion(v)}</span>
                    </span>
                    {active ? <Icon icon={Tick02Icon} draw strokeWidth={2.4} /> : null}
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="rounded-2xl bg-paper px-4 py-3.5 text-sm text-ink-soft">Este navegador no tiene voces. Abre el panel en Chrome, Edge o Safari.</p>
          )}
        </div>

        <div className="grid gap-2">
          <p className="text-sm font-medium">Velocidad</p>
          <Tabs label="Velocidad" value={String(sound.rate)} onChange={(rate) => change({ rate: Number(rate) })} options={RATES} />
        </div>

        <label className="grid gap-3">
          <span className="text-sm font-medium">Volumen</span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.1}
            value={sound.volume}
            onChange={(e) => setSound({ volume: Number(e.target.value) })}
            onPointerUp={() => previewSound()}
            onKeyUp={(e) => e.key.startsWith("Arrow") && previewSound()}
            className="h-6 w-full cursor-pointer accent-ink"
          />
        </label>

        <div className="grid gap-4">
          <Row title="Decir quién pagó">
            <Switch checked={sound.payer} disabled={!sound.on} label="Decir quién pagó" onChange={(payer) => change({ payer })} />
          </Row>
          <Row title="Decir el banco">
            <Switch checked={sound.bank} disabled={!sound.on} label="Decir el banco" onChange={(bank) => change({ bank })} />
          </Row>
          <Row title="Campanita antes de la voz">
            <Switch checked={sound.chime} disabled={!sound.on} label="Campanita antes de la voz" onChange={(chime) => change({ chime }, true)} />
          </Row>
        </div>

        <Button variant="soft" disabled={!sound.on} onClick={() => previewSound(true)} className="w-full">
          <Icon icon={VolumeHighIcon} /> Probar
        </Button>
      </fieldset>
    </div>
  );
}

const Row = ({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4">
    <div className="min-w-0">
      <p className="font-medium">{title}</p>
      {text ? <p className="mt-0.5 text-sm text-ink-soft">{text}</p> : null}
    </div>
    {children}
  </div>
);

const regions = new Intl.DisplayNames("es", { type: "region" });

/** «Microsoft Salome Online (Natural) - Spanish (Colombia)» → «Salome» */
const voiceName = ({ name }: SpeechSynthesisVoice) =>
  name
    .replace(/^Microsoft\s+/i, "")
    .replace(/\s+-\s+.*$/, "")
    .replace(/\s*\(.*$/, "")
    .replace(/\s+Online$/i, "");

function voiceRegion({ lang, localService }: SpeechSynthesisVoice) {
  const region = lang.split(/[-_]/).find((part, i) => i && /^([A-Z]{2}|\d{3})$/i.test(part));
  const place = region ? regions.of(region.toUpperCase()) : lang;
  return localService ? place : `${place}, necesita internet`;
}
