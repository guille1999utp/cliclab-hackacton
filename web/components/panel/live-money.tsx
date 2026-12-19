"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { formatCop } from "@/lib/format";
import { MONEY } from "@/lib/queries";
import type { Incoming } from "@/lib/types";
import { announce, startSound } from "@/lib/voice/sound";

const FALLBACK_MS = 5_000;
const RETRY_MS = 3_000;

/**
 * La plata en tiempo real: llega por una conexión abierta, se anuncia y refresca el
 * panel. Además se pregunta cada 5 s, por si entró justo en un corte.
 */
export function LiveMoney() {
  const client = useQueryClient();

  useEffect(() => startSound(), []);

  useEffect(() => {
    let cursor = "";
    let stopped = false;
    let pulling = false;
    let again = false;
    let source: EventSource | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => MONEY.forEach((key) => void client.invalidateQueries({ queryKey: [key] }));

    /** Lo mismo llega por la conexión y por la pregunta de cada 5 s: se anuncia una vez. */
    const told = new Set<string>();
    const tell = (items: Incoming[]) => {
      const fresh = items.filter((i) => !told.has(i.id));
      if (!fresh.length) return;
      fresh.forEach((i) => {
        told.add(i.id);
        toast(`Entraron ${formatCop(i.amount)}${i.payerName ? ` de ${i.payerName}` : ""}`);
      });
      announce(fresh);
      refresh();
    };

    const pull = async () => {
      if (pulling) return void (again = true);
      pulling = true;
      try {
        do {
          again = false;
          const { data, cursor: next } = await api.get<{ data: Incoming[]; cursor: string }>(`/notices/incoming${cursor ? `?after=${encodeURIComponent(cursor)}` : ""}`);
          if (stopped) return;
          cursor = next;
          tell(data);
        } while (again);
      } catch {
        // Sin conexión: la próxima vuelta lo recupera desde el mismo punto.
      } finally {
        pulling = false;
      }
    };

    const connect = () => {
      source = new EventSource("/api/v1/live");
      source.onopen = () => void pull();
      source.onmessage = (e: MessageEvent<string>) => {
        const income = JSON.parse(e.data) as Incoming | null;
        if (income) tell([income]);
        else refresh();
      };
      source.onerror = () => {
        // Un corte lo reintenta solo; un error del servidor, no.
        if (source?.readyState === EventSource.CLOSED && !stopped) retry = setTimeout(connect, RETRY_MS);
      };
    };

    void pull();
    connect();
    const fallback = setInterval(pull, FALLBACK_MS);
    return () => {
      stopped = true;
      source?.close();
      clearTimeout(retry);
      clearInterval(fallback);
    };
  }, [client]);

  return null;
}
