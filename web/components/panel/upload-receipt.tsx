"use client";

import { HelpCircleIcon, Image02Icon, ImageUpload01Icon } from "@hugeicons/core-free-icons";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, useMotionValue } from "motion/react";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { Money } from "@/components/ui/money";
import { Skeleton } from "@/components/ui/states";
import { ATTEMPT_LOOK, LookBadge, paymentLook } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/toast";
import { api, errorText } from "@/lib/api";
import { useMediaQuery } from "@/lib/hooks";
import { MONEY } from "@/lib/queries";
import { isReceiptFile, receiptImage } from "@/lib/receipt-file";
import type { ReceiptVerdict } from "@/lib/types";
import { DropStage, type DropState } from "./drop-stage";
import { ReceiptSources, type Source } from "./receipt-sources";

interface Item {
  id: string;
  file: File;
  /** Vacío mientras se abre un PDF. */
  url: string | null;
  verdict?: ReceiptVerdict;
  error?: string;
}

const ACCEPT: Record<Source, string> = { camera: "image/*", photos: "image/*", file: "image/*,.heic,.heif,application/pdf" };

/** Lo que se sabe del archivo antes de soltarlo: cuántos son y de qué tipo. Sin tipo, se acepta (HEIC). */
function peek(e: DragEvent) {
  const items = [...(e.dataTransfer?.items ?? [])].filter((i) => i.kind === "file");
  const good = items.filter((i) => !i.type || i.type.startsWith("image/") || i.type === "application/pdf");
  return { count: Math.max(1, good.length), wrong: items.length > 0 && !good.length };
}

/** Botón flotante y zona de soltar en toda la pantalla: lee el comprobante y dice si cruza. */
export function UploadReceipt({ onSeePayment }: { onSeePayment: (id: string) => void }) {
  const client = useQueryClient();
  const inputs = { camera: useRef<HTMLInputElement>(null), photos: useRef<HTMLInputElement>(null), file: useRef<HTMLInputElement>(null) };
  const phone = useMediaQuery("(max-width: 1023px)");
  const queue = useRef(Promise.resolve());
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [drop, setDrop] = useState<DropState | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  async function review(item: Item) {
    let result: Partial<Item>;
    try {
      const image = await receiptImage(item.file);
      if (!item.url) setItems((all) => all.map((i) => (i.id === item.id ? { ...i, url: URL.createObjectURL(image) } : i)));
      result = { verdict: await api.upload<ReceiptVerdict>("/receipts", image) };
      MONEY.forEach((key) => void client.invalidateQueries({ queryKey: [key] }));
    } catch (err) {
      result = { error: errorText(err) };
    }
    setItems((all) => all.map((i) => (i.id === item.id ? { ...i, ...result } : i)));
  }

  /** De a uno y en orden: dos copias del mismo comprobante se reconocen entre ellas. */
  const enqueue = (item: Item) => (queue.current = queue.current.then(() => review(item)));

  function add(files: File[]) {
    const images = files.filter(isReceiptFile);
    if (!images.length) return toast("Solo leemos imágenes y PDF.", "error");
    const added = images.map((file) => ({ id: crypto.randomUUID(), file, url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null }));
    setItems(open ? [...added, ...items] : added);
    setOpen(true);
    added.forEach(enqueue);
  }

  function retry(item: Item) {
    setItems((all) => all.map((i) => (i.id === item.id ? { ...i, error: undefined } : i)));
    void enqueue(item);
  }

  function pick(source: Source) {
    setChoosing(false);
    inputs[source].current?.click();
  }
  /** En el celular se escoge de dónde; en el computador se abren los archivos de una vez. */
  const start = () => (phone ? setChoosing(true) : pick("file"));

  const onFiles = useEffectEvent(add);
  useEffect(() => {
    // No se cuentan entradas y salidas: los navegadores no siempre las emparejan. Mientras el
    // archivo esté encima llega `dragover` sin parar, así que el silencio es que ya se fue.
    let active = false;
    let silence: ReturnType<typeof setTimeout> | undefined;
    const carriesFiles = (e: DragEvent) => Boolean(e.dataTransfer?.types.includes("Files"));
    const close = () => {
      active = false;
      setDrop((d) => (d?.phase === "in" ? d : null));
    };
    const closeIn = (ms: number) => {
      clearTimeout(silence);
      silence = setTimeout(close, ms);
    };
    const over = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      closeIn(900);
      if (active) {
        x.set(e.clientX);
        y.set(e.clientY);
        return;
      }
      active = true;
      x.jump(e.clientX);
      y.jump(e.clientY);
      setDrop({ phase: "over", from: { x: e.clientX, y: e.clientY }, ...peek(e) });
    };
    const leave = (e: DragEvent) => {
      if (active && !e.relatedTarget) closeIn(200);
    };
    const drop = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      clearTimeout(silence);
      active = false;
      const files = [...e.dataTransfer!.files];
      const good = files.filter(isReceiptFile).length;
      const from = { x: e.clientX, y: e.clientY };
      setDrop((d) => (good ? { from, ...d, phase: "in", wrong: false, count: good } : null));
      onFiles(files);
    };
    const paste = (e: ClipboardEvent) => {
      const images = [...(e.clipboardData?.files ?? [])].filter(isReceiptFile);
      if (images.length) onFiles(images);
    };
    window.addEventListener("dragenter", over);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      clearTimeout(silence);
      window.removeEventListener("dragenter", over);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, [x, y]);

  return (
    <>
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
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) add(files);
          }}
        />
      ))}
      <Button data-tour="subir" size="lg" onClick={start} className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 px-5 shadow-raised sm:right-6 lg:right-8 lg:bottom-8">
        <Icon icon={ImageUpload01Icon} /> Subir comprobante
      </Button>

      <AnimatePresence>{drop ? <DropStage key="soltar" state={drop} x={x} y={y} onDone={() => setDrop(null)} /> : null}</AnimatePresence>
      <ReceiptSources open={choosing} onOpenChange={setChoosing} onPick={pick} />

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={items.length > 1 ? "Tus comprobantes" : "Tu comprobante"}
        footer={
          <Button variant="soft" onClick={start} className="w-full">
            <Icon icon={ImageUpload01Icon} /> Subir otro
          </Button>
        }
      >
        <ul aria-live="polite" className="divide-y divide-line">
          {items.map((item) => (
            <li key={item.id} className="flex gap-4 py-5 first:pt-1 last:pb-1 sm:gap-5">
              <Thumb item={item} />
              <div className="min-w-0 flex-1">
                <Result
                  item={item}
                  onRetry={() => retry(item)}
                  onSeePayment={(id) => {
                    setOpen(false);
                    onSeePayment(id);
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

function Thumb({ item }: { item: Item }) {
  const [broken, setBroken] = useState(false);
  const reading = !item.verdict && !item.error;
  return (
    <div className="relative grid h-44 w-28 shrink-0 place-items-center overflow-hidden rounded-2xl bg-paper text-ink-soft sm:h-52 sm:w-34">
      {broken || !item.url ? (
        <Icon icon={Image02Icon} className="size-7" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.url} alt="El comprobante que subiste" onError={() => setBroken(true)} className="size-full object-cover object-top" />
      )}
      {reading ? <span aria-hidden className="absolute inset-x-0 top-0 h-1/3 animate-scan bg-linear-to-b from-transparent to-lime/70" /> : null}
    </div>
  );
}

const UNREADABLE = { ...paymentLook("NOT_FOUND", "MANUAL"), label: "No se pudo leer", icon: HelpCircleIcon };

function look({ outcome }: ReceiptVerdict) {
  if (outcome === "DUPLICATE" || outcome === "WRONG_DESTINATION") return ATTEMPT_LOOK[outcome];
  if (outcome === "REJECTED") return UNREADABLE;
  return outcome === "PENDING" ? paymentLook("PENDING", "MANUAL") : null;
}

function explain(v: ReceiptVerdict): { title: string; text: string } {
  switch (v.outcome) {
    case "VERIFIED":
      return { title: "Sí cruza", text: "El banco avisó este pago y el comprobante coincide." };
    case "PENDING":
      return { title: "Todavía no cruza", text: "El banco no ha avisado este pago. Apenas avise, lo marcamos como verificado." };
    case "DUPLICATE":
      return v.certain
        ? { title: "No cruza, está repetido", text: "Este comprobante ya se había usado. No lo sumamos otra vez." }
        : { title: "Parece repetido", text: "Ya hay un pago con el mismo monto y la misma hora. No lo sumamos otra vez." };
    case "WRONG_DESTINATION":
      return { title: "No cruza, fue a otra cuenta", text: `La plata llegó a ${v.destination}, y esa no es una de tus cuentas.` };
    case "ATTACHED":
      return { title: "Foto guardada", text: "Ese pago ya estaba, pero le faltaba la foto. Ya quedó." };
    case "REJECTED":
      return { title: v.title ?? "No pudimos leerlo", text: [v.text, v.tip && `${v.tip}.`].filter(Boolean).join(" ") };
  }
}

function Result({ item: { verdict, error }, onRetry, onSeePayment }: { item: Item; onRetry: () => void; onSeePayment: (id: string) => void }) {
  if (error) {
    return (
      <>
        <p className="font-display text-xl font-semibold tracking-tight">No pudimos revisarlo</p>
        <p className="mt-1.5 text-pretty text-ink-soft">{error}</p>
        <Button variant="soft" onClick={onRetry} className="mt-4">
          Intentar otra vez
        </Button>
      </>
    );
  }
  if (!verdict) {
    return (
      <>
        <p className="font-medium">Leyendo el comprobante</p>
        <div className="mt-4 grid gap-2.5">
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </>
    );
  }
  const { title, text } = explain(verdict);
  const { payment } = verdict;
  const badge = look(verdict) ?? paymentLook(payment?.status ?? "VERIFIED", payment?.origin ?? "MANUAL");
  return (
    <div className="animate-rise">
      <LookBadge look={badge} draw />
      {verdict.amount === null ? null : (
        <p className="mt-3 font-display text-3xl leading-none font-bold tracking-[-0.04em] sm:text-4xl">
          <Money value={verdict.amount} />
        </p>
      )}
      <p className="mt-3 font-display text-xl leading-snug font-semibold tracking-tight">{title}</p>
      <p className="mt-1 text-pretty text-ink-soft">{text}</p>
      {payment && !payment.receiptUrl && verdict.outcome !== "DUPLICATE" ? <p className="mt-2 text-sm text-ink-soft">No alcanzamos a guardar la foto, pero el pago sí quedó.</p> : null}
      {payment ? (
        <Button onClick={() => onSeePayment(payment.id)} className="mt-4">
          {verdict.outcome === "DUPLICATE" ? "Ver el original" : "Ver el pago"}
        </Button>
      ) : verdict.outcome === "WRONG_DESTINATION" ? (
        <Link href="/sospechosos" className={buttonClass("primary", "md", "mt-4")}>
          Ver sospechosos
        </Link>
      ) : null}
    </div>
  );
}
