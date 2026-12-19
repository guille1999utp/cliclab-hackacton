"use client";

import { Copy01Icon, Image02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useState, type ReactNode } from "react";
import { BankLogo, useFindBank } from "@/components/ui/bank-logo";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { Money } from "@/components/ui/money";
import { LoadError, Skeleton } from "@/components/ui/states";
import { ATTEMPT_LOOK, LookBadge, paymentLook, StatusBadge } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatBogota, formatTime, maskPhone } from "@/lib/format";
import { useUrlState } from "@/lib/hooks";
import { useApprove, usePayment } from "@/lib/queries";
import type { NoticeChannel, PaymentDetail } from "@/lib/types";

const CHANNEL: Record<NoticeChannel, string> = {
  EMAIL: "correo",
  SMS: "SMS",
  PUSH: "notificación de la app del banco",
  SIMULATED: "simulación del laboratorio",
};

/** El detalle vive en `?detalle=`: el bot enlaza directo aquí. */
export function PaymentDetailModal() {
  const url = useUrlState();
  const id = url.get("detalle");
  // Se conserva el último para que el contenido no desaparezca durante el cierre.
  const [shown, setShown] = useState(id);
  if (id && id !== shown) setShown(id);
  const { data, isError, refetch } = usePayment(id ?? shown);

  return (
    <Modal open={Boolean(id)} onOpenChange={(open) => !open && url.set({ detalle: null })} title="Detalle del pago" desktop="side" mobile="fullscreen">
      {data ? <Detail payment={data} /> : isError ? <LoadError onRetry={refetch} /> : <DetailSkeleton />}
    </Modal>
  );
}

function Detail({ payment: p }: { payment: PaymentDetail }) {
  const findBank = useFindBank();
  const look = paymentLook(p.status, p.origin);
  const notice = p.notices[0];
  const source =
    p.origin === "BANK" && notice
      ? `Aviso del banco por ${CHANNEL[notice.channel]} a las ${formatTime(notice.receivedAt)}`
      : `Comprobante ${p.origin === "MANUAL" ? "subido desde el panel" : "por WhatsApp"}${p.reportedByName ? ` ${p.origin === "MANUAL" ? "por" : "de"} ${p.reportedByName}` : ""} a las ${formatTime(p.createdAt)}`;

  return (
    <div className="grid gap-6 pb-2">
      <div className={cn("rounded-panel bg-linear-to-br to-paper p-6", look.wash)}>
        <StatusBadge status={p.status} origin={p.origin} draw className="bg-card/80" />
        <p className="mt-4 font-display text-5xl leading-none font-bold tracking-[-0.045em]">
          <Money value={p.amount} />
        </p>
        <p className="mt-2">{p.payerName ?? "Sin nombre"}</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        <Fact label="Fecha y hora">{formatBogota(p.occurredAt)}</Fact>
        <Fact label="Banco">
          {p.bankLabel ? (
            <span className="flex items-center gap-2">
              <BankLogo bank={findBank(p.bankLabel)} size="sm" /> {p.bankLabel}
            </span>
          ) : (
            "Sin dato"
          )}
        </Fact>
        <Fact label="Referencia">{p.reference ? <CopyText text={p.reference} /> : "Sin dato"}</Fact>
        <Fact label="Cuenta destino">{p.accountLabel ?? (p.destinationLast4 ? `Termina en ${p.destinationLast4}` : "Sin dato")}</Fact>
        <div className="col-span-2">
          <Fact label="Cómo llegó">{source}</Fact>
        </div>
      </dl>

      <section>
        <h3 className="font-display text-lg font-semibold tracking-tight">Quién lo confirmó</h3>
        <ol className="mt-3">
          {p.origin !== "BANK" ? <Moment title="Comprobante recibido" time={p.createdAt} /> : null}
          {p.notices.map((n) => (
            <Moment key={n.id} title={`Aviso del banco por ${CHANNEL[n.channel]}`} time={n.receivedAt}>
              <blockquote className="mt-2 rounded-2xl bg-paper px-4 py-3 text-sm leading-relaxed break-words text-ink-soft">{n.excerpt}</blockquote>
            </Moment>
          ))}
          <Moment title={p.status === "VERIFIED" && !p.notices.length ? "Aprobado a mano" : look.label} time={p.status === "VERIFIED" ? p.verifiedAt : null} last done={p.status === "VERIFIED"} />
        </ol>
      </section>

      <section>
        <h3 className="font-display text-lg font-semibold tracking-tight">Comprobante</h3>
        {p.receiptUrl ? <Receipt src={p.receiptUrl} /> : <p className="mt-2 text-ink-soft">{p.origin === "BANK" ? "Este pago no tiene comprobante. El banco lo avisó, pero nadie mandó la foto." : "No guardamos la foto de este comprobante."}</p>}
      </section>

      {p.suspicious.length ? (
        <section>
          <h3 className="font-display text-lg font-semibold tracking-tight">Intentos relacionados</h3>
          <ul className="mt-3 grid gap-3">
            {p.suspicious.map((s) => (
              <li key={s.id} className="rounded-2xl bg-paper p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <LookBadge look={ATTEMPT_LOOK[s.kind]} />
                  <span className="text-ink-soft tabular-nums">{formatBogota(s.attemptedAt)}</span>
                </div>
                <p className="mt-2">{s.reason}</p>
                {s.reportedByPhone ? <p className="mt-1 text-ink-soft">Lo mandó {s.reportedByName ?? maskPhone(s.reportedByPhone)}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {p.status === "VERIFIED" ? null : <ApproveButton id={p.id} />}
    </div>
  );
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-sm text-ink-soft">{label}</dt>
    <dd className="mt-0.5 font-medium break-words">{children}</dd>
  </div>
);

function Moment({ title, time, children, last = false, done = true }: { title: string; time: string | null; children?: ReactNode; last?: boolean; done?: boolean }) {
  return (
    <li className="relative pb-5 pl-8 last:pb-0">
      {last ? null : <span aria-hidden className="absolute top-6 bottom-0 left-[0.6875rem] w-px bg-line" />}
      <span aria-hidden className={cn("absolute top-0.5 left-0 grid size-5.5 place-items-center rounded-full", done ? "bg-ink text-lime" : "ring-2 ring-line ring-inset")}>{done ? <Icon icon={Tick02Icon} draw className="size-3.5" strokeWidth={3} /> : null}</span>
      <p className="flex flex-wrap justify-between gap-x-4">
        <span className="font-medium">{title}</span>
        {time ? <span className="text-sm text-ink-soft tabular-nums">{formatBogota(time)}</span> : null}
      </p>
      {children}
    </li>
  );
}

export function CopyText({ text }: { text: string }) {
  return (
    <button type="button" onClick={() => navigator.clipboard.writeText(text).then(() => toast("Referencia copiada"))} aria-label={`Copiar ${text}`} className="group -my-2 inline-flex min-h-11 max-w-full items-center gap-2 text-left">
      <span className="truncate">{text}</span>
      <Icon icon={Copy01Icon} className="size-4 text-ink-soft group-hover:text-ink" />
    </button>
  );
}

function Receipt({ src }: { src: string }) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [open, setOpen] = useState(false);
  if (state === "error") {
    return (
      <p className="mt-2 flex items-center gap-2 text-ink-soft">
        <Icon icon={Image02Icon} /> No pudimos cargar la foto.
      </p>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={state !== "ok"} aria-label="Ver el comprobante grande" className="relative mt-3 block h-72 w-full overflow-hidden rounded-panel bg-paper">
        {state === "loading" ? <Skeleton className="absolute inset-0 rounded-panel" /> : null}
        {/* La sirve el API con la sesión: next/image no puede pedirla. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Comprobante de pago" onLoad={() => setState("ok")} onError={() => setState("error")} className={cn("size-full object-contain transition-[opacity,filter] duration-500", state === "loading" && "opacity-0 blur-lg")} />
      </button>
      <Modal open={open} onOpenChange={setOpen} title="Comprobante" desktop="fullscreen" mobile="fullscreen" elevated>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Comprobante de pago" className="mx-auto max-h-[calc(100dvh-8rem)] w-auto max-w-full rounded-2xl object-contain" />
      </Modal>
    </>
  );
}

function ApproveButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const approve = useApprove();
  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)} className="w-full">
        Aprobar a mano
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Aprobar a mano"
        desktop="origin"
        size="slim"
        elevated
        footer={
          <Button loading={approve.isPending} onClick={() => approve.mutate(id, { onSuccess: () => { setOpen(false); toast("Pago aprobado"); } })} className="w-full">
            Sí, ya entró
          </Button>
        }
      >
        <p className="leading-relaxed text-ink-soft">¿Confirmas que la plata sí entró? Revisa primero en la app de tu banco.</p>
      </Modal>
    </>
  );
}

const DetailSkeleton = () => (
  <div className="grid gap-6 pb-2">
    <Skeleton className="h-44 rounded-panel" />
    <div className="grid grid-cols-2 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-11" />
      ))}
    </div>
    <Skeleton className="h-28" />
    <Skeleton className="h-72 rounded-panel" />
  </div>
);
