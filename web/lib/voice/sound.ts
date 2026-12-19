"use client";

import { useSyncExternalStore } from "react";
import { toast } from "@/components/ui/toast";
import type { Incoming } from "../types";
import { incomePhrase, summaryPhrase } from "./phrase";

/** Ajustes del sonido, guardados en este navegador: las voces son las de cada equipo. */
export interface SoundSettings {
  on: boolean;
  /** `voiceURI`. `null`: la mejor en español que haya. */
  voice: string | null;
  rate: number;
  volume: number;
  chime: boolean;
  payer: boolean;
  bank: boolean;
}

const KEY = "sientro:sonido";
const DEFAULTS: SoundSettings = { on: false, voice: null, rate: 1, volume: 1, chime: true, payer: true, bank: false };
const SAMPLE: Incoming = { id: "muestra", amount: 38500, payerName: "Yurani Castaño", bankLabel: "Nequi" };
const CROWD = 4;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  // Los cambios hechos en otra pestaña.
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

let raw: string | null = null;
let settings = DEFAULTS;
function read(): SoundSettings {
  const next = localStorage.getItem(KEY);
  if (next !== raw) {
    raw = next;
    try {
      settings = { ...DEFAULTS, ...(JSON.parse(next ?? "{}") as Partial<SoundSettings>) };
    } catch {
      settings = DEFAULTS;
    }
  }
  return settings;
}

export function setSound(patch: Partial<SoundSettings>) {
  localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
  if (patch.on === false) {
    queue = [];
    hush();
  }
  emit();
}

export const useSound = () => useSyncExternalStore(subscribe, read, () => DEFAULTS);

/** `blocked`: está encendido pero el navegador pide un toque en la página antes de dejar sonar. */
type Status = "idle" | "speaking" | "blocked";
const status = (): Status => (busy ? "speaking" : read().on && !unlocked ? "blocked" : "idle");
export const useSoundStatus = () => useSyncExternalStore(subscribe, status, () => "idle" as Status);

/* Voces */

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;
/** Las de adorno del Mac: están en la lista, pero ninguna es la primera opción. */
const NOVELTY = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|abuel[ao])\b/i;
const score = (v: SpeechSynthesisVoice) => {
  const lang = v.lang.replace("_", "-").toLowerCase();
  const region = lang.startsWith("es-co") ? 0 : /^es-(419|mx|us)/.test(lang) ? 1 : 2;
  return (NOVELTY.test(v.name) ? 100 : 0) + (/natural|premium|enhanced|mejorada/i.test(v.name) ? 0 : 10) + region * 2 + (v.localService ? 0 : 1);
};

const NO_VOICES: SpeechSynthesisVoice[] = [];
let voices = NO_VOICES;
let voiceCount = -1;
function readVoices(): SpeechSynthesisVoice[] {
  if (!canSpeak()) return NO_VOICES;
  const all = speechSynthesis.getVoices();
  if (all.length !== voiceCount) {
    voiceCount = all.length;
    const unique = [...new Map(all.map((v) => [v.voiceURI, v])).values()];
    const spanish = unique.filter((v) => /^es\b/i.test(v.lang.replace("_", "-")));
    voices = (spanish.length ? spanish : unique).sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
  }
  return voices;
}

export const useVoices = () =>
  useSyncExternalStore(
    (cb) => {
      if (!canSpeak()) return () => {};
      speechSynthesis.addEventListener?.("voiceschanged", cb);
      return () => speechSynthesis.removeEventListener?.("voiceschanged", cb);
    },
    readVoices,
    () => NO_VOICES,
  );

export const pickVoice = (uri: string | null, list = readVoices()) => list.find((v) => v.voiceURI === uri) ?? list[0];

/* Motor */

let unlocked = false;
let leader = false;
let busy = false;
let audio: AudioContext | undefined;
let queue: Incoming[] = [];
/** Chrome suelta la locución a mitad de camino si nadie la sujeta. */
let current: SpeechSynthesisUtterance | undefined;
let turn = 0;

/** Los navegadores no dejan sonar una página que nadie ha tocado. Va dentro de un clic o una tecla. */
export function unlockSound() {
  if (unlocked) return;
  unlocked = true;
  audio ??= new AudioContext();
  void audio.resume();
  emit();
  takeLead();
}

/** Corta lo que esté sonando. Lo que falta por anunciar sigue en la fila. */
function hush() {
  turn++;
  if (canSpeak()) speechSynthesis.cancel();
}

/** Una moneda: dos notas cortas. */
async function chime(volume: number) {
  if (!audio) return;
  await audio.resume();
  const at = audio.currentTime + 0.02;
  for (const [note, start, length] of [[988, 0, 0.09], [1319, 0.09, 0.45]] as const) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.value = note;
    gain.gain.setValueAtTime(0.0001, at + start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.35 * volume), at + start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + start + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at + start);
    osc.stop(at + start + length);
  }
  await new Promise((r) => setTimeout(r, 420));
}

/**
 * Dice el texto y avisa si de verdad sonó. Con plazos: el motor de Chrome a veces
 * se cuelga sin dar error, y un `end` sin `start` es una locución que descartó.
 */
function utter(text: string, voice: SpeechSynthesisVoice | undefined, { rate, volume }: SoundSettings): Promise<boolean> {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    current = u;
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "es-CO";
    u.rate = rate;
    u.volume = volume;
    let started = false;
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      if (current === u) current = undefined;
      resolve(ok);
    };
    const giveUp = () => {
      // Primero el resultado: cortar también dispara `error`, y ese se lee como «lo corté yo».
      finish(started);
      speechSynthesis.cancel();
    };
    let timer = setTimeout(giveUp, 4000);
    u.onstart = () => {
      started = true;
      clearTimeout(timer);
      timer = setTimeout(giveUp, 5000 + (text.length * 130) / rate);
    };
    u.onend = () => finish(started);
    u.onerror = (e) => finish(e.error === "interrupted" || e.error === "canceled");
    // Chrome duerme el motor si pasa un rato callado.
    speechSynthesis.resume();
    speechSynthesis.speak(u);
  });
}

async function say(text: string, mine: number) {
  if (!canSpeak()) return;
  const s = read();
  const voice = pickVoice(s.voice);
  if (await utter(text, voice, s)) return;
  if (mine !== turn) return;
  // Segundo intento con una voz del equipo: las de red fallan sin internet.
  const local = readVoices().find((v) => v.localService && v !== voice) ?? voice;
  if ((await utter(text, local, s)) || mine !== turn) return;
  if (!s.chime) await chime(s.volume);
  toast("La voz no respondió. Cierra el navegador y vuelve a abrirlo.", "error");
}

async function drain() {
  if (busy) return;
  busy = true;
  emit();
  while (queue.length) {
    const mine = turn;
    const s = read();
    const batch = queue.length > CROWD ? queue.splice(0) : queue.splice(0, 1);
    if (s.chime) await chime(s.volume);
    if (mine === turn) await say(batch.length > 1 ? summaryPhrase(batch) : incomePhrase(batch[0]!, s), mine);
  }
  busy = false;
  emit();
}

/** Anuncia la plata que entró. Si hay varias pestañas abiertas, habla una sola. */
export function announce(items: Incoming[]) {
  if (!read().on || !unlocked || !leader) return;
  queue.push(...items);
  void drain();
}

/** Deja oír cómo va a sonar, con los ajustes de este momento. */
export function previewSound(withChime = false) {
  unlockSound();
  hush();
  const mine = turn;
  const s = read();
  // Safari exige que la primera voz salga en el mismo clic: sin campanita no se espera nada.
  const speak = () => (mine === turn ? say(incomePhrase(SAMPLE, s), mine) : undefined);
  void (withChime && s.chime ? chime(s.volume).then(speak) : speak());
}

/* Una sola pestaña habla: la última que estuvo a la vista. */

const LOCK = "sientro:voz";
let running = false;
let waiting = false;
let release: (() => void) | undefined;

function takeLead() {
  if (!running || !unlocked || leader) return;
  if (!navigator.locks) {
    leader = true;
    return;
  }
  void navigator.locks.request(LOCK, { steal: true }, hold).catch(waitForLead);
}

/** Otra pestaña tomó la voz: esta vuelve a hablar cuando esa se cierre. */
function waitForLead() {
  leader = false;
  if (waiting || !running) return;
  waiting = true;
  void navigator.locks
    .request(LOCK, () => {
      waiting = false;
      return hold();
    })
    .catch(waitForLead);
}

async function hold() {
  if (!running) return;
  leader = true;
  try {
    await new Promise<void>((resolve) => (release = resolve));
  } finally {
    leader = false;
  }
}

/** Se llama al montar el panel. Devuelve cómo apagarlo. */
export function startSound(): () => void {
  running = true;
  // Si ya se tocó algo antes de llegar aquí (el login), no hace falta otro toque.
  if (navigator.userActivation?.hasBeenActive && read().on) unlockSound();
  else takeLead();
  const onTouch = () => {
    if (read().on) unlockSound();
  };
  const onShow = () => {
    if (document.visibilityState === "visible") takeLead();
  };
  const awake = setInterval(() => {
    if (read().on && !busy && canSpeak()) speechSynthesis.resume();
  }, 10_000);
  window.addEventListener("click", onTouch, true);
  window.addEventListener("keydown", onTouch, true);
  document.addEventListener("visibilitychange", onShow);
  return () => {
    running = false;
    clearInterval(awake);
    window.removeEventListener("click", onTouch, true);
    window.removeEventListener("keydown", onTouch, true);
    document.removeEventListener("visibilitychange", onShow);
    queue = [];
    hush();
    release?.();
  };
}
