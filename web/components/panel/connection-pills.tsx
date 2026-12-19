"use client";

import { SmartPhone01Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { GmailLogo } from "@/components/brand/gmail-logo";
import { Icon } from "@/components/ui/icon";
import { OpenBot } from "@/components/ui/open-bot";
import { toast } from "@/components/ui/toast";
import { connectGmail } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { Dashboard } from "@/lib/types";

const pill = (tone: "on" | "off") => cn("group inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 py-2 text-left text-sm transition-colors", tone === "on" ? "bg-emerald-100 text-emerald-950 hover:bg-emerald-200/70" : "bg-card text-ink ring-1 ring-line hover:ring-ink/40");

function Content({ icon, children }: { icon: IconSvgElement | "gmail"; children: ReactNode }) {
  return (
    <>
      {icon === "gmail" ? <GmailLogo className="w-4.5" /> : <Icon icon={icon} className="size-4.5" />}
      <span>{children}</span>
    </>
  );
}

/** Por dónde nos llegan los avisos del banco, y si está vivo. */
export function ConnectionPills({ gmail, phones }: Pick<Dashboard, "gmail" | "phones">) {
  const now = useNow();
  const [busy, setBusy] = useState(false);
  async function connect() {
    setBusy(true);
    const problem = await connectGmail("/inicio");
    setBusy(false);
    if (problem) toast(problem, "error");
  }
  return (
    <div className="flex flex-wrap gap-2">
      {gmail.connected ? (
        <Link href="/ajustes#correo" className={pill("on")}>
          <Content icon="gmail">Gmail conectado, revisado {timeAgo(gmail.lastSyncAt, now)}</Content>
        </Link>
      ) : (
        <button type="button" disabled={busy} onClick={connect} className={pill("off")}>
          <Content icon="gmail">
            Sin Gmail. <strong className="font-semibold underline underline-offset-4">Conectar</strong>
          </Content>
        </button>
      )}
      <Link href="/ajustes#celulares" className={pill(phones.count ? "on" : "off")}>
        <Content icon={SmartPhone01Icon}>
          {phones.count ? (
            <>Celular conectado, {phones.lastEventAt ? `último aviso ${timeAgo(phones.lastEventAt, now)}` : "todavía sin avisos"}</>
          ) : (
            <>
              Sin celular. <strong className="font-semibold underline underline-offset-4">Conectar</strong>
            </>
          )}
        </Content>
      </Link>
      <OpenBot className={pill("off")}>
        <Content icon={WhatsappIcon}>Abrir el bot</Content>
      </OpenBot>
    </div>
  );
}
