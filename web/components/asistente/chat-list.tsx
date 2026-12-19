"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { LoadError, Skeleton } from "@/components/ui/states";
import { useChats, useDeleteChat, type Chat } from "@/lib/assistant";
import { cn } from "@/lib/cn";
import { bogotaDay } from "@/lib/format";

const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" });

function groups(chats: Chat[]) {
  const today = bogotaDay();
  const yesterday = bogotaDay(-1);
  const week = bogotaDay(-7);
  const label = (c: Chat) => {
    const day = dayOf.format(new Date(c.lastMessageAt));
    return day === today ? "Hoy" : day === yesterday ? "Ayer" : day > week ? "Esta semana" : "Antes";
  };
  return ["Hoy", "Ayer", "Esta semana", "Antes"].map((name) => ({ name, chats: chats.filter((c) => label(c) === name) })).filter((g) => g.chats.length);
}

export function ChatList({ current, onOpen, onDeleted }: { current: string | null; onOpen: (id: string) => void; onDeleted: (id: string) => void }) {
  const { data, isError, refetch } = useChats();
  const remove = useDeleteChat();
  const [deleting, setDeleting] = useState<Chat | null>(null);
  if (isError && !data) return <LoadError onRetry={() => refetch()} />;
  if (!data) return <div className="grid gap-2">{[80, 65, 90, 55].map((w) => <Skeleton key={w} className="h-11 rounded-2xl" />)}</div>;
  if (!data.length) return <p className="px-3 py-2 text-sm text-pretty text-ink-soft">Aquí quedan tus conversaciones para retomarlas cuando quieras.</p>;
  return (
    <>
      <div className="grid grid-cols-1 gap-4">
        {groups(data).map((g) => (
          <section key={g.name} className="min-w-0">
            <h3 className="px-3 pb-1 text-xs text-ink-soft">{g.name}</h3>
            <ul className="grid grid-cols-1 gap-0.5">
              {g.chats.map((c) => (
                <li key={c.id} className={cn("group/chat relative flex items-center rounded-2xl transition-colors", c.id === current ? "bg-ink/8" : "hover:bg-ink/5")}>
                  <button type="button" aria-current={c.id === current || undefined} onClick={() => onOpen(c.id)} className="h-11 min-w-0 flex-1 truncate rounded-2xl px-3 text-left text-[0.95rem] lg:group-hover/chat:pr-11">{c.title}</button>
                  <button type="button" aria-label={`Borrar «${c.title}»`} onClick={() => setDeleting(c)} className="grid size-11 shrink-0 place-items-center rounded-2xl text-ink-soft transition-opacity lg:absolute lg:right-0 hover:text-danger focus-visible:opacity-100 lg:opacity-0 lg:group-hover/chat:opacity-100">
                    <Icon icon={Delete02Icon} className="size-4.5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Modal open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="¿Borrar esta conversación?" size="slim" elevated>
        <p className="text-ink-soft">Se borra «{deleting?.title}». Los pagos y cambios que hiciste ahí se quedan.</p>
        <div className="mt-5 flex gap-2">
          <Button variant="soft" onClick={() => setDeleting(null)} className="flex-1">Cancelar</Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              deleting &&
              remove.mutate(deleting.id, {
                onSuccess: () => {
                  onDeleted(deleting.id);
                  setDeleting(null);
                },
              })
            }
            className="flex-1"
          >
            Borrar
          </Button>
        </div>
      </Modal>
    </>
  );
}
