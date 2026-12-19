"use client";

import { AiChat02Icon, Alert02Icon, ArrowDown02Icon, ChartColumnIcon, MessageMultiple01Icon, MoneyReceive02Icon, PencilEdit02Icon, TableIcon } from "@hugeicons/core-free-icons";
import type { UIMessage } from "ai";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { DropStage } from "@/components/panel/drop-stage";
import { PaymentDetailModal } from "@/components/panel/payment-detail";
import { useReceiptDrop } from "@/components/panel/use-receipt-drop";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { EmptyState, LoadError, Skeleton } from "@/components/ui/states";
import { ApiError } from "@/lib/api";
import { useChatThread, useChats } from "@/lib/assistant";
import { cn } from "@/lib/cn";
import { useUrlState } from "@/lib/hooks";
import { ChatList } from "./chat-list";
import { Composer } from "./composer";
import { Thread } from "./thread";
import { useAssistant, useStickToEnd } from "./use-assistant";

const EXPO = [0.16, 1, 0.3, 1] as const;

/** La conversación abierta vive en `?chat=`. La nueva no está en la URL hasta el primer mensaje. */
export function AssistantView() {
  const url = useUrlState();
  const [draft, setDraft] = useState(() => crypto.randomUUID());
  const [listOpen, setListOpen] = useState(false);
  const chats = useChats();
  const open = url.get("chat");
  const id = open ?? draft;
  const title = chats.data?.find((c) => c.id === open)?.title;

  /** El borrador siempre es nuevo: así volver a una conversación la pide completa al API. */
  function go(chat: string | null) {
    setDraft(crypto.randomUUID());
    setListOpen(false);
    if (chat !== open) url.set({ chat, detalle: null }, true);
  }
  const list = <ChatList current={open} onOpen={go} onDeleted={(deleted) => deleted === open && go(null)} />;

  return (
    <div className="grid h-full min-h-0 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-1 lg:gap-8">
      <aside aria-label="Conversaciones" className="hidden min-h-0 flex-col gap-4 lg:flex">
        <Button variant="card" onClick={() => go(null)} className="w-full justify-start px-4">
          <Icon icon={PencilEdit02Icon} /> Conversación nueva
        </Button>
        <div className="-mr-2 min-h-0 flex-1 overflow-y-auto pr-2 [scrollbar-width:thin]">{list}</div>
      </aside>

      <div className="flex items-center gap-2 pb-2 lg:hidden">
        <button type="button" onClick={() => setListOpen(true)} className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-ink/6 px-3.5 text-left font-medium">
          <Icon icon={MessageMultiple01Icon} className="size-5 shrink-0" />
          <span className="truncate">{title ?? "Conversaciones"}</span>
        </button>
        <Button variant="soft" onClick={() => go(null)} aria-label="Conversación nueva" className="w-11 px-0"><Icon icon={PencilEdit02Icon} /></Button>
      </div>
      <Modal open={listOpen} onOpenChange={setListOpen} title="Conversaciones">{list}</Modal>

      {id === draft ? <Conversation key={id} id={id} initial={[]} rated={{}} onStart={() => open !== id && url.set({ chat: id })} /> : <Saved key={id} id={id} onNew={() => go(null)} />}
      <PaymentDetailModal />
    </div>
  );
}

function Saved({ id, onNew }: { id: string; onNew: () => void }) {
  const { data, error, refetch } = useChatThread(id);
  if (data) return <Conversation id={id} initial={data.messages} rated={data.helpful} onStart={() => {}} />;
  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return <EmptyState icon={AiChat02Icon} title="Esa conversación ya no está" action={<Button onClick={onNew}>Empezar otra</Button>}>La borraste o es de otro negocio.</EmptyState>;
  }
  if (error) return <LoadError onRetry={() => refetch()} />;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 overflow-hidden pt-2">
      <Skeleton className="h-11 w-3/5 self-end rounded-3xl" />
      <div className="grid gap-3"><Skeleton className="h-60 rounded-3xl" /><Skeleton className="h-5 w-4/5" /><Skeleton className="h-5 w-3/5" /></div>
      <Skeleton className="h-11 w-2/5 self-end rounded-3xl" />
    </div>
  );
}

const IDEAS = [
  { icon: MoneyReceive02Icon, short: "¿Cómo voy hoy?", text: "¿Cuánto he vendido hoy y cómo voy frente a ayer?" },
  { icon: ChartColumnIcon, short: "Gráfica de la semana", text: "Muéstrame una gráfica de lo que entró cada día en los últimos 7 días" },
  { icon: Alert02Icon, short: "¿Qué no ha entrado?", text: "¿Qué pagos de hoy no han entrado y cuántos sospechosos tengo?" },
  { icon: TableIcon, short: "Excel del mes", text: "Hazme una hoja con los pagos de este mes" },
];

function Conversation({ id, initial, rated, onStart }: { id: string; initial: UIMessage[]; rated: Record<string, boolean>; onStart: () => void }) {
  const chat = useAssistant({ id, initial, rated, onStart });
  const [text, setText] = useState("");
  const { box, onScroll, away, toEnd } = useStickToEnd(chat.messages);
  const { drop, clear, x, y } = useReceiptDrop(chat.attach);
  const empty = !chat.messages.length;

  async function send(value = text) {
    setText("");
    toEnd();
    if (!(await chat.send(value))) setText(value);
  }

  return (
    <section aria-label="Conversación" className={cn("flex min-h-0 min-w-0 flex-col", empty && "lg:justify-center lg:pb-[10vh]")}>
      {empty ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-2 py-4 text-center lg:flex-none lg:pb-8">
          <LogoMark animated className="size-14" />
          <h2 className="mt-5 font-display text-[clamp(1.75rem,7vw,2.5rem)] leading-[1.05] font-bold tracking-[-0.045em] text-balance">¿Qué quieres saber?</h2>
          <p className="mt-2.5 max-w-sm text-pretty text-ink-soft">Pregunta por tus ventas, manda un comprobante o pídeme registrar un pago.</p>
        </div>
      ) : (
        <div className="relative min-h-0 flex-1">
          <div ref={box} onScroll={onScroll} tabIndex={-1} className="-mx-4 h-full overflow-y-auto overscroll-contain px-4 [scrollbar-width:thin]">
            <div className="mx-auto max-w-3xl pt-2 pb-6"><Thread chat={chat} /></div>
          </div>
          <AnimatePresence>
            {away ? (
              <motion.button type="button" aria-label="Bajar al final" onClick={() => toEnd()} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.2 }} className="absolute bottom-3 left-1/2 -ml-5.5 grid size-11 place-items-center rounded-full bg-card shadow-raised">
                <Icon icon={ArrowDown02Icon} />
              </motion.button>
            ) : null}
          </AnimatePresence>
        </div>
      )}

      <motion.div layout="position" layoutDependency={empty} transition={{ duration: 0.55, ease: EXPO }} className={cn("mx-auto w-full max-w-3xl shrink-0 pb-2", empty && "flex flex-col-reverse gap-3 lg:flex-col lg:gap-4")}>
        <Composer chat={chat} value={text} onChange={setText} onSend={(value) => void send(value)} />
        {empty ? (
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:justify-center lg:px-0">
            {IDEAS.map((idea, i) => (
              <motion.li key={idea.short} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 + i * 0.05, ease: EXPO }} className="shrink-0">
                <Button variant="soft" disabled={chat.busy} onClick={() => void send(idea.text)} className="px-4"><Icon icon={idea.icon} className="size-4.5" /> {idea.short}</Button>
              </motion.li>
            ))}
          </ul>
        ) : null}
      </motion.div>
      <AnimatePresence>{drop ? <DropStage key="soltar" state={drop} x={x} y={y} onDone={clear} /> : null}</AnimatePresence>
    </section>
  );
}
