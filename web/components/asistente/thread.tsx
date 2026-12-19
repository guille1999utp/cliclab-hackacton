"use client";

import { Alert02Icon, Cancel01Icon, Copy01Icon, Image02Icon, RefreshIcon, ThumbsDownIcon, ThumbsUpIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import type { UIMessage } from "ai";
import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { verdictLook } from "@/components/panel/upload-receipt";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { LookBadge, paymentLook } from "@/components/ui/status-badge";
import { isTool, RECEIPT_PART, textOf, toolLabel, type ReceiptPart, type ToolPart } from "@/lib/assistant";
import { cn } from "@/lib/cn";
import { formatCop } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import { ApprovalCard } from "./approval-card";
import { Artifact, hasCard } from "./artifacts";
import { Markdown } from "./markdown";
import type { Assistant } from "./use-assistant";

export function Thread({ chat }: { chat: Assistant }) {
  const { messages, status, error } = chat;
  const last = messages.at(-1);
  const working = status === "submitted" || status === "streaming";
  return (
    <ol aria-live="polite" aria-busy={working} className="grid grid-cols-1 gap-7">
      {messages.map((m) =>
        m.role === "user" ? (
          <Asked key={m.id} message={m} />
        ) : (
          <li key={m.id} className="min-w-0">
            <Answer message={m} live={working && m === last} last={m === last} chat={chat} />
          </li>
        ),
      )}
      {status === "submitted" && last?.role === "user" ? (
        <li><Working label="Pensando" /></li>
      ) : null}
      {error ? (
        <li role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-danger/8 p-4 text-danger">
          <p className="flex min-w-52 flex-1 items-start gap-2.5"><Icon icon={Alert02Icon} className="mt-0.5 size-5 shrink-0" /> {error}</p>
          <Button size="sm" onClick={chat.retry}><Icon icon={RefreshIcon} className="size-4.5" /> Reintentar</Button>
        </li>
      ) : null}
    </ol>
  );
}

function Asked({ message }: { message: UIMessage }) {
  const text = textOf(message);
  const receipts = message.parts.flatMap((p) => (p.type === RECEIPT_PART ? [(p as unknown as { data: ReceiptPart }).data] : []));
  return (
    <motion.li initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="flex flex-col items-end gap-2">
      {receipts.length ? <ul className="grid w-full max-w-sm gap-2">{receipts.map((r, i) => <Receipt key={i} receipt={r} />)}</ul> : null}
      {text ? <p className="max-w-[85%] rounded-3xl rounded-br-lg bg-indigo px-4 py-2.5 break-words whitespace-pre-wrap text-white">{text}</p> : null}
    </motion.li>
  );
}

function Receipt({ receipt: { outcome, payment, amount, preview } }: { receipt: ReceiptPart }) {
  const url = useUrlState();
  const [broken, setBroken] = useState(false);
  const src = preview ?? payment?.receiptUrl;
  const look = verdictLook({ outcome }) ?? paymentLook("VERIFIED", "MANUAL");
  const value = amount ?? payment?.amount;
  return (
    <li>
      <button type="button" disabled={!payment} onClick={() => payment && url.set({ detalle: payment.id }, true)} className="flex w-full items-center gap-3 rounded-3xl bg-card p-2.5 pr-4 text-left transition-transform enabled:active:scale-[0.98]">
        <span className="grid h-18 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-ink/6 text-ink-soft">
          {src && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="Comprobante" onError={() => setBroken(true)} className="size-full object-cover object-top" />
          ) : (
            <Icon icon={Image02Icon} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-xl font-semibold tracking-tight tabular-nums">{value ? formatCop(value) : "Comprobante"}</span>
          <LookBadge look={look} className="mt-1.5" />
        </span>
      </button>
    </li>
  );
}

type Block = { key: string } & ({ kind: "text"; text: string } | { kind: "summaries"; parts: ToolPart[] } | { kind: "approval"; parts: ToolPart[] } | { kind: "tool"; part: ToolPart });

/** Agrupa las partes: los resúmenes van lado a lado y las confirmaciones, en una sola tarjeta. */
function blocksOf(message: UIMessage): Block[] {
  const tools = message.parts.filter(isTool);
  const blocks: Block[] = [];
  message.parts.forEach((part, i) => {
    const key = `${message.id}-${i}`;
    const before = blocks.at(-1);
    if (part.type === "text") {
      if (part.text.trim()) blocks.push({ key, kind: "text", text: part.text });
      return;
    }
    if (!isTool(part)) return;
    if (part.state === "approval-requested") {
      if (before?.kind === "approval") before.parts.push(part);
      else blocks.push({ key, kind: "approval", parts: [part] });
      return;
    }
    if (part.toolName === "resumen" && part.state === "output-available" && !errorOf(part)) {
      if (before?.kind === "summaries") before.parts.push(part);
      else blocks.push({ key, kind: "summaries", parts: [part] });
      return;
    }
    // Buscar fue solo el paso previo: la tarjeta de confirmar ya trae esos mismos pagos.
    const isStep = (part.toolName === "buscar_pagos" || part.toolName === "sospechosos" || part.toolName === "mi_negocio") && tools.slice(tools.indexOf(part) + 1).some((t) => toolLabel(t.toolName).write);
    if (!isStep || part.state !== "output-available") blocks.push({ key, kind: "tool", part });
  });
  return blocks;
}

const errorOf = (part: ToolPart) => (part.output as { error?: string } | null)?.error;

function Answer({ message, live, last, chat }: { message: UIMessage; live: boolean; last: boolean; chat: Assistant }) {
  const blocks = blocksOf(message);
  const lastPart = message.parts.at(-1);
  const writing = lastPart?.type === "text" && lastPart.text.trim();
  const running = lastPart && isTool(lastPart) && ["input-streaming", "input-available", "approval-responded"].includes(lastPart.state) ? lastPart : null;
  const asking = last && blocks.some((b) => b.kind === "approval");
  return (
    <div className="grid grid-cols-1 gap-3">
      {blocks.map((b) =>
        // Siguió con otra cosa: esa tarjeta ya no se puede contestar.
        b.kind === "approval" && !last ? <Step key={b.key} icon={Cancel01Icon}>No se hizo ningún cambio</Step> : <BlockView key={b.key} block={b} live={live} chat={chat} />,
      )}
      {live && !writing && !asking ? <Working label={running ? toolLabel(running.toolName).doing : "Pensando"} /> : null}
      {!live && !asking ? <Actions message={message} chat={chat} /> : null}
    </div>
  );
}

function BlockView({ block, live, chat }: { block: Block; live: boolean; chat: Assistant }) {
  if (block.kind === "text") return <Markdown text={block.text} />;
  if (block.kind === "approval") return <ApprovalCard parts={block.parts} disabled={live} onAnswer={chat.approve} />;
  if (block.kind === "summaries") {
    return (
      <Appear>
        <div className={cn("grid items-start gap-3", block.parts.length > 1 && "md:grid-cols-2")}>
          {block.parts.map((p) => <Artifact key={p.toolCallId} part={p} />)}
        </div>
      </Appear>
    );
  }
  const { part } = block;
  const label = toolLabel(part.toolName);
  if (part.state === "output-denied") {
    const reason = part.approval?.reason;
    return <Step icon={Cancel01Icon}>{reason && !/^La persona/.test(reason) ? reason : "No se hizo ningún cambio"}</Step>;
  }
  if (part.state === "output-error") return <Step icon={Alert02Icon}>Ese paso no salió</Step>;
  if (part.state !== "output-available") return null;
  const error = errorOf(part);
  if (error) return <Step icon={Alert02Icon}>{error}</Step>;
  const card = label.write || hasCard(part.toolName);
  return (
    <>
      {label.write || !card ? <Step icon={Tick02Icon}>{label.done}</Step> : null}
      {card ? <Appear><Artifact part={part} /></Appear> : null}
    </>
  );
}

const Appear = ({ children }: { children: ReactNode }) => (
  <motion.div initial={{ opacity: 0, y: 12, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="min-w-0 empty:hidden">
    {children}
  </motion.div>
);

const Step = ({ icon, children }: { icon: typeof Tick02Icon; children: ReactNode }) => (
  <p className="flex items-start gap-2 text-sm text-ink-soft"><Icon icon={icon} className="mt-0.5 size-4 shrink-0" strokeWidth={2} /> <span className="min-w-0">{children}</span></p>
);

const Working = ({ label }: { label: string }) => (
  <p role="status" className="flex items-center gap-2.5 text-ink-soft">
    <LogoMark animated className="size-7" />
    <span className="animate-shimmer">{label}</span>
    <span aria-hidden className="flex gap-1">
      {[0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${i * 0.16}s` }} className="size-1.5 animate-[dot_1.2s_ease-in-out_infinite] rounded-full bg-ink-faint" />)}
    </span>
  </p>
);

function Actions({ message, chat }: { message: UIMessage; chat: Assistant }) {
  const [copied, setCopied] = useState(false);
  const text = textOf(message);
  if (!text) return null;
  const helpful = chat.helpful[message.id] ?? null;
  const button = "grid size-9 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-ink/6 hover:text-ink aria-pressed:bg-ink/8 aria-pressed:text-ink";
  async function copy() {
    await navigator.clipboard.writeText(text.replace(/\*\*/g, ""));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div className="-mt-1 -ml-2 flex gap-0.5">
      <button type="button" aria-label="Copiar" title="Copiar" onClick={copy} className={button}><Icon icon={copied ? Tick02Icon : Copy01Icon} className="size-4.5" /></button>
      <button type="button" aria-label="Me sirvió" title="Me sirvió" aria-pressed={helpful === true} onClick={() => chat.rate(message.id, helpful === true ? null : true)} className={button}><Icon icon={ThumbsUpIcon} className="size-4.5" /></button>
      <button type="button" aria-label="No me sirvió" title="No me sirvió" aria-pressed={helpful === false} onClick={() => chat.rate(message.id, helpful === false ? null : false)} className={button}><Icon icon={ThumbsDownIcon} className="size-4.5" /></button>
    </div>
  );
}
