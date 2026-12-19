"use client";

import { HelpCircleIcon, Image02Icon, ImageUpload01Icon } from "@hugeicons/core-free-icons";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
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
import { MONEY } from "@/lib/queries";
import type { ReceiptVerdict } from "@/lib/types";

interface Item {
  id: string;
  file: File;
  url: string;
  verdict?: ReceiptVerdict;
  error?: string;
}

const LARGE = 4_000_000;
const isImage = (file: File) => file.type.startsWith("image/") || /\.hei[cf]$/i.test(file.name);

/** Las fotos muy pesadas se achican antes de subir. Si el navegador no sabe abrirla, va como está. */
async function lighten(file: File): Promise<Blob> {
  if (file.size <= LARGE) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? file), "image/jpeg", 0.85));
  } catch {
    return file;
  }
}

/** Botón flotante y zona de soltar en toda la pantalla: lee el comprobante y dice si cruza. */
export function UploadReceipt({ onSeePayment }: { onSeePayment: (id: string) => void }) {
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const queue = useRef(Promise.resolve());
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);

  async function review(item: Item) {
    let result: Partial<Item>;
    try {
      result = { verdict: await api.upload<ReceiptVerdict>("/receipts", await lighten(item.file)) };
      MONEY.forEach((key) => void client.invalidateQueries({ queryKey: [key] }));
    } catch (err) {
      result = { error: errorText(err) };
    }
    setItems((all) => all.map((i) => (i.id === item.id ? { ...i, ...result } : i)));
  }

  /** De a uno y en orden: dos copias del mismo comprobante se reconocen entre ellas. */
  const enqueue = (item: Item) => (queue.current = queue.current.then(() => review(item)));

  function add(files: File[]) {
    const images = files.filter(isImage);
    if (!images.length) return toast("Solo leemos imágenes: JPG, PNG, WebP o HEIC.", "error");
    const added = images.map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }));
    setItems(open ? [...added, ...items] : added);
    setOpen(true);
    added.forEach(enqueue);
  }

  function retry(item: Item) {
    setItems((all) => all.map((i) => (i.id === item.id ? { ...i, error: undefined } : i)));
    void enqueue(item);
  }

  const onFiles = useEffectEvent(add);
  useEffect(() => {
    // Cada elemento por el que pasa el archivo avisa entrada y salida: se sale de verdad al llegar a cero.
    let depth = 0;
    const carriesFiles = (e: DragEvent) => Boolean(e.dataTransfer?.types.includes("Files"));
    const enter = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      depth++;
      setOver(true);
    };
    const move = (e: DragEvent) => {
      if (carriesFiles(e)) e.preventDefault();
    };
    const leave = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setOver(false);
    };
    const drop = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      onFiles([...e.dataTransfer!.files]);
    };
    const paste = (e: ClipboardEvent) => {
      const images = [...(e.clipboardData?.files ?? [])].filter(isImage);
      if (images.length) onFiles(images);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", move);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", move);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, []);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) add(files);
        }}
      />
      <Button data-tour="subir" size="lg" onClick={() => input.current?.click()} className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 px-5 shadow-raised sm:right-6 lg:right-8 lg:bottom-8">
        <Icon icon={ImageUpload01Icon} /> Subir comprobante
      </Button>

      <AnimatePresence>
        {over ? (
          <motion.div initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.02 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="pointer-events-none fixed inset-3 z-[180] grid place-items-center rounded-4xl bg-indigo/94 text-center text-paper shadow-raised">
            <div className="px-6">
              <span className="mx-auto grid size-24 place-items-center rounded-panel bg-lime text-ink">
                <Icon icon={ImageUpload01Icon} draw className="size-11" />
              </span>
              <p className="mt-7 font-display text-4xl leading-tight font-bold tracking-[-0.04em] sm:text-5xl">Suelta el comprobante</p>
              <p className="mt-3 text-lg text-paper/85">Lo leemos y te decimos si cruza con un pago.</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={items.length > 1 ? "Tus comprobantes" : "Tu comprobante"}
        footer={
          <Button variant="soft" onClick={() => input.current?.click()} className="w-full">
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
      {broken ? (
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
