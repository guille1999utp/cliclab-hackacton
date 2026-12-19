"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const MAX_SECONDS = 90;
const RATE = 16_000;

interface Session {
  stream: MediaStream;
  context: AudioContext;
  recorder: MediaRecorder;
  chunks: Blob[];
  analyser: AnalyserNode;
  /** El volumen más alto que se oyó: si es casi cero, el micrófono está mudo. */
  peak: number;
}

export type RecorderError = "denied" | "missing" | "busy" | "silent";

/** Graba del micrófono y entrega un WAV liviano (16 kHz, un canal): así da igual el formato de cada navegador. */
export function useRecorder() {
  const session = useRef<Session | null>(null);
  const [recording, setRecording] = useState(false);

  const release = useCallback(() => {
    const live = session.current;
    session.current = null;
    setRecording(false);
    live?.stream.getTracks().forEach((track) => track.stop());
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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await context.resume();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.4;
      context.createMediaStreamSource(stream).connect(analyser);
      const recorder = new MediaRecorder(stream);
      const live: Session = { stream, context, recorder, chunks: [], analyser, peak: 0 };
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
    return Math.min(1, Math.pow(rms * 5.5, 0.75));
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
    live.stream.getTracks().forEach((track) => track.stop());
    setRecording(false);
    try {
      if (live.peak < 0.003) return "silent";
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

  return { recording, start, finish, cancel: release, level };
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
