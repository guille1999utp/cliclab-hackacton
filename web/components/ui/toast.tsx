"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSyncExternalStore } from "react";
import { Alert02Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

interface Toast {
  id: number;
  text: string;
  tone: "ok" | "error";
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: Toast[] = [];

const update = (next: Toast[]) => {
  toasts = next;
  listeners.forEach((l) => l());
};

/** Aviso corto. Se va solo a los 4,5 s. */
export function toast(text: string, tone: Toast["tone"] = "ok") {
  const id = nextId++;
  update([...toasts.slice(-2), { id, text, tone }]);
  setTimeout(() => update(toasts.filter((t) => t.id !== id)), 4500);
}

export function Toaster() {
  const items = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => toasts,
    () => EMPTY,
  );
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[200] flex flex-col items-center gap-2">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -24, scale: 0.94, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -12, filter: "blur(8px)" }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="flex max-w-md items-center gap-3 rounded-2xl bg-ink py-3 pr-5 pl-4 text-sm text-white shadow-raised"
          >
            <Icon icon={t.tone === "ok" ? CheckmarkCircle02Icon : Alert02Icon} draw className={cn(t.tone === "ok" ? "text-lime" : "text-peach")} />
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
