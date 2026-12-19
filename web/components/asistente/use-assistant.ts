"use client";

import { useChat } from "@ai-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses, type UIMessage } from "ai";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { api, errorText } from "@/lib/api";
import { isTool, rateAnswer, RECEIPT_PART, textOf, toolLabel, type ReceiptPart } from "@/lib/assistant";
import { MONEY } from "@/lib/queries";
import { isReceiptFile, receiptImage } from "@/lib/receipt-file";
import type { ReceiptVerdict } from "@/lib/types";

const MAX_FILES = 5;

/** «sí», «dale pues»: con una tarjeta abierta vale lo mismo que tocar el botón. */
const YES = /^(por favor |pues |ah[ií] )?(s[ií]|sip|dale|hazlo|h[aá]gale|h[aá]galo|listo|ok|okay|vale|claro|confirmo|adelante|de una|correcto|eso)(?:[\s,.!]+(s[ií]|dale|hazlo|h[aá]gale|h[aá]galo|listo|ok|pues|por favor|porfa|gracias|claro|de una|confirmo))*[\s.!]*$/i;

export interface Attachment {
  id: string;
  file: File;
  url: string | null;
}

/** Solo viaja lo nuevo: el mensaje, o lo que se contestó en una tarjeta. El historial lo pone el API. */
const transport = new DefaultChatTransport<UIMessage>({
  prepareSendMessagesRequest: ({ id, messages, trigger }) => {
    const url = `/api/v1/assistant/chats/${id}/messages`;
    const last = messages.at(-1);
    if (last?.role === "assistant") {
      const approvals = last.parts.flatMap((p) => (isTool(p) && p.state === "approval-responded" && p.approval ? [{ id: p.approval.id, approved: p.approval.approved === true }] : []));
      return { api: url, body: { approvals } };
    }
    const receipts = (last?.parts ?? []).flatMap((p) => {
      if (p.type !== RECEIPT_PART) return [];
      const { outcome, payment, amount, destination, text } = (p as unknown as { data: ReceiptPart }).data;
      return [{ outcome, paymentId: payment?.id ?? null, amount, destination, text: text?.slice(0, 400) ?? null }];
    });
    return { api: url, body: { message: { text: last ? textOf(last) : "", receipts }, retry: trigger === "regenerate-message" } };
  },
});

/** El API manda `{ error: { message } }`; el SDK lo entrega como texto. */
function readError(error: Error): string {
  try {
    return (JSON.parse(error.message) as { error: { message: string } }).error.message;
  } catch {
    return error.message.includes("fetch") ? "No pudimos conectarnos. Revisa tu internet e intenta otra vez." : error.message || "No pude responder. Intenta otra vez.";
  }
}

export function useAssistant({ id, initial, rated, onStart }: { id: string; initial: UIMessage[]; rated: Record<string, boolean>; onStart: () => void }) {
  const client = useQueryClient();
  const [files, setFiles] = useState<Attachment[]>([]);
  const [reading, setReading] = useState(false);
  const [helpful, setHelpful] = useState<Record<string, boolean | null>>(rated);

  const { messages, sendMessage, status, stop, error, regenerate, addToolApprovalResponse } = useChat({
    id,
    messages: initial,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onFinish: ({ message }) => {
      const refresh = () => void client.invalidateQueries({ queryKey: ["chats"] });
      refresh();
      // El título se escribe aparte y llega un momento después.
      setTimeout(refresh, 2500);
      const changed = message.parts.some((p) => isTool(p) && p.state === "output-available" && (toolLabel(p.toolName).write || p.toolName === "revisar_correo"));
      if (changed) [...MONEY, "me", "accounts", "members"].forEach((key) => void client.invalidateQueries({ queryKey: [key] }));
    },
  });
  const busy = reading || status === "submitted" || status === "streaming";

  const attach = useCallback((picked: File[]) => {
    const good = picked.filter(isReceiptFile);
    if (!good.length) return toast("Solo leemos imágenes y PDF.", "error");
    setFiles((all) => {
      if (all.length + good.length > MAX_FILES) toast(`Máximo ${MAX_FILES} comprobantes por mensaje.`, "error");
      return [...all, ...good.map((file) => ({ id: crypto.randomUUID(), file, url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null }))].slice(0, MAX_FILES);
    });
  }, []);
  const approve = (ids: string[], approved: boolean) => ids.forEach((approvalId) => void addToolApprovalResponse({ id: approvalId, approved }));
  const detach = (fileId: string) => setFiles((all) => all.filter((f) => f.id !== fileId));

  /** Devuelve si salió, para que el cuadro se vacíe solo entonces. */
  async function send(raw: string): Promise<boolean> {
    const text = raw.trim();
    if (busy || (!text && !files.length)) return false;
    const waiting = (messages.at(-1)?.parts ?? []).flatMap((p) => (isTool(p) && p.state === "approval-requested" && p.approval ? [p.approval.id] : []));
    if (waiting.length && !files.length && YES.test(text)) {
      approve(waiting, true);
      return true;
    }
    let receipts: ReceiptPart[] = [];
    if (files.length) {
      setReading(true);
      try {
        // De a uno y en orden: dos copias del mismo comprobante se reconocen entre ellas.
        for (const { file, url } of files) {
          const image = await receiptImage(file);
          const { outcome, payment, amount, destination, title, text: why } = await api.upload<ReceiptVerdict>("/receipts", image);
          receipts = [...receipts, { outcome, payment, amount, destination, text: [title, why].filter(Boolean).join(". ") || null, preview: url ?? URL.createObjectURL(image) }];
        }
      } catch (err) {
        toast(errorText(err), "error");
        return false;
      } finally {
        setReading(false);
      }
      setFiles([]);
      MONEY.forEach((key) => void client.invalidateQueries({ queryKey: [key] }));
    }
    onStart();
    void sendMessage({ parts: [...receipts.map((data) => ({ type: RECEIPT_PART, data }) as const), ...(text ? [{ type: "text" as const, text }] : [])] });
    return true;
  }

  function rate(messageId: string, value: boolean | null) {
    const before = helpful[messageId] ?? null;
    setHelpful((all) => ({ ...all, [messageId]: value }));
    rateAnswer(messageId, value).catch((err: unknown) => {
      setHelpful((all) => ({ ...all, [messageId]: before }));
      toast(errorText(err), "error");
    });
  }

  return {
    messages,
    status,
    busy,
    reading,
    error: error ? readError(error) : null,
    files,
    attach,
    detach,
    send,
    stop,
    retry: () => void regenerate(),
    approve,
    helpful,
    rate,
  };
}
export type Assistant = ReturnType<typeof useAssistant>;

/** Sigue el final mientras llega la respuesta, salvo que la persona haya subido a releer. */
export function useStickToEnd(messages: UIMessage[]) {
  const box = useRef<HTMLDivElement>(null);
  const stuck = useRef(true);
  const lastTop = useRef(0);
  const [away, setAway] = useState(false);
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    // Solo se suelta si la persona subió: bajar animado también pasa por aquí lejos del final.
    if (near) stuck.current = true;
    else if (el.scrollTop < lastTop.current) stuck.current = false;
    lastTop.current = el.scrollTop;
    setAway(!near && !stuck.current);
  };
  const toEnd = useCallback((behavior: ScrollBehavior = "smooth") => {
    stuck.current = true;
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior });
  }, []);
  useEffect(() => {
    if (stuck.current) box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [messages]);
  const started = messages.length > 0;
  // Las tarjetas crecen después de pintarse (logos, gráficas): también se siguen.
  useEffect(() => {
    const content = box.current?.firstElementChild;
    if (!content) return;
    const watch = new ResizeObserver(() => stuck.current && box.current?.scrollTo({ top: box.current.scrollHeight }));
    watch.observe(content);
    return () => watch.disconnect();
  }, [started]);
  return { box, onScroll, away, toEnd };
}
