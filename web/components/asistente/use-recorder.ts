"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const MAX_SECONDS = 90;
const RATE = 16_000;

/** Micrófonos que instalan Teams, Zoom y otros: no captan la voz, pero a veces el navegador los usa por defecto. */
const VIRTUAL = /virtual|teams|zoom|blackhole|loopback|soundflower|vb-?audio|cable|obs|aggregate|agregado/i;
const BUILT_IN = /built-?in|macbook|integrad|interno|internal/i;
const PSEUDO_IDS = ["default", "communications", ""];
/** Un micrófono encendido siempre deja algo de ruido; por debajo de esto está mudo. */
const DEAD = 0.0001;
const DEAD_AFTER_MS = 1200;

const quality = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

interface Session {
  context: AudioContext;
  recorder: MediaRecorder;
  chunks: Blob[];
  analyser: AnalyserNode;
  /** Por aquí pasa el sonido: permite cambiar de micrófono sin cortar la grabación. */
  input: GainNode;
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  /** Los que faltan por probar si este resulta mudo. */
  spare: MediaDeviceInfo[];
  since: number;
  switching: boolean;
  /** El volumen más alto que se oyó. */
  peak: number;
}

export type RecorderError = "denied" | "missing" | "busy" | "silent";

const openDevice = (device: MediaDeviceInfo) => navigator.mediaDevices.getUserMedia({ audio: { ...quality, deviceId: { exact: device.deviceId } } });
const stop = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop());

/** El micrófono por defecto, salvo que sea uno virtual: ahí se usa el primero de verdad. */
async function openMic() {
  const first = await navigator.mediaDevices.getUserMedia({ audio: quality });
  const track = first.getAudioTracks()[0]!;
  const real = (await navigator.mediaDevices.enumerateDevices())
    .filter((d) => d.kind === "audioinput" && !PSEUDO_IDS.includes(d.deviceId) && !VIRTUAL.test(d.label))
    .sort((a, b) => Number(BUILT_IN.test(b.label)) - Number(BUILT_IN.test(a.label)));
  if (!VIRTUAL.test(track.label)) {
    const using = track.getSettings().deviceId;
    return { stream: first, spare: real.filter((d) => d.deviceId !== using && !track.label.includes(d.label)) };
  }
  for (const [i, device] of real.entries()) {
    const stream = await openDevice(device).catch(() => null);
    if (!stream) continue;
    stop(first);
    return { stream, spare: real.slice(i + 1) };
  }
  return { stream: first, spare: [] };
}

/** Graba del micrófono y entrega un WAV liviano (16 kHz, un canal): así da igual el formato de cada navegador. */
export function useRecorder() {
  const session = useRef<Session | null>(null);
  const [recording, setRecording] = useState(false);

  const release = useCallback(() => {
    const live = session.current;
    session.current = null;
    setRecording(false);
    if (live) stop(live.stream);
    void live?.context.close().catch(() => {});
  }, []);
  // Salir de la página suelta el micrófono.
  useEffect(() => release, [release]);

  const start = useCallback(async (): Promise<RecorderError | null> => {
    if (session.current) return null;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return "missing";
    // El contexto nace con el toque: Safari no deja crearlo después de esperar el permiso.
    const context = new AudioContext();
    try {
      const { stream, spare } = await openMic();
      await context.resume();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      const input = context.createGain();
      const output = context.createMediaStreamDestination();
      input.connect(analyser);
      input.connect(output);
      const source = context.createMediaStreamSource(stream);
      source.connect(input);
      const recorder = new MediaRecorder(output.stream);
      const live: Session = { context, recorder, chunks: [], analyser, input, stream, source, spare, since: performance.now(), switching: false, peak: 0 };
      recorder.ondataavailable = (e) => e.data.size && live.chunks.push(e.data);
      recorder.start(250);
      session.current = live;
      setRecording(true);
      return null;
    } catch (err) {
      void context.close().catch(() => {});
      const name = err instanceof DOMException ? err.name : "";
      return name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "missing" : "busy";
    }
  }, []);

  /** De 0 a 1, para la onda. */
  const level = useCallback(() => {
    const live = session.current;
    if (!live) return 0;
    const wave = new Float32Array(live.analyser.fftSize);
    live.analyser.getFloatTimeDomainData(wave);
    const rms = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
    live.peak = Math.max(live.peak, rms);
    if (live.peak < DEAD && live.spare.length && !live.switching && performance.now() - live.since > DEAD_AFTER_MS) void nextMic(live, () => session.current === live);
    // Frente a lo más fuerte que se ha oído: con el micrófono bajito la onda igual se mueve.
    return Math.min(1, Math.pow(rms / Math.max(0.02, live.peak * 0.85), 0.8));
  }, []);

  /** El nombre del micrófono si lleva un rato sin oír nada. */
  const mute = useCallback(() => {
    const live = session.current;
    if (!live || live.switching || live.peak >= 0.001 || performance.now() - live.since < DEAD_AFTER_MS * 2) return null;
    return live.stream.getAudioTracks()[0]?.label.replace(/^(default|predeterminado) - /i, "").replace(/ \([^)]*\)$/, "") || "tu micrófono";
  }, []);

  const finish = useCallback(async (): Promise<Blob | "silent"> => {
    const live = session.current;
    if (!live) return "silent";
    const { recorder, chunks, context } = live;
    await new Promise<void>((done) => {
      recorder.onstop = () => done();
      if (recorder.state === "inactive") done();
      else recorder.stop();
    });
    stop(live.stream);
    setRecording(false);
    try {
      if (live.peak < 0.0008) return "silent";
      const audio = await context.decodeAudioData(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer());
      const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * RATE)), RATE);
      const source = offline.createBufferSource();
      source.buffer = audio;
      source.connect(offline.destination);
      source.start();
      return wav((await offline.startRendering()).getChannelData(0));
    } finally {
      release();
    }
  }, [release]);

  return { recording, start, finish, cancel: release, level, mute };
}

/** Cambia al siguiente micrófono sin cortar la grabación. */
async function nextMic(live: Session, current: () => boolean) {
  live.switching = true;
  const device = live.spare.shift()!;
  const stream = await openDevice(device).catch(() => null);
  if (stream && !current()) return stop(stream);
  if (stream) {
    live.source.disconnect();
    stop(live.stream);
    live.stream = stream;
    live.source = live.context.createMediaStreamSource(stream);
    live.source.connect(live.input);
  }
  live.since = performance.now();
  live.switching = false;
}

function wav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view], { type: "audio/wav" });
}
