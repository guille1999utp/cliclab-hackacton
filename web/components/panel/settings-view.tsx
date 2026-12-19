"use client";

import { Delete02Icon, SmartPhone01Icon, UserAdd01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { BankLogo, useFindBank } from "@/components/ui/bank-logo";
import { BankPicker, hasPartialDigits, toAccounts, type BankSelection } from "@/components/ui/bank-picker";
import { Button, buttonClass, ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal/modal";
import { OpenBot } from "@/components/ui/open-bot";
import { PhoneInput } from "@/components/ui/phone-input";
import { Skeleton } from "@/components/ui/states";
import { GmailLogo } from "@/components/brand/gmail-logo";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { errorText } from "@/lib/api";
import { connectGmail } from "@/lib/auth-client";
import { DEV_TOOLS } from "@/lib/config";
import { maskPhone, timeAgo } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { isMobile, PHONE_ERROR } from "@/lib/phone";
import { useAccounts, useAddAccount, useAddMember, useBanks, useDevices, useMe, useMembers, useRemoveAccount, useRemoveDevice, useToggleMember, useUpdateBusiness } from "@/lib/queries";
import type { Business } from "@/lib/types";
import { PairDevice } from "./pair-device";

const SECTIONS = [
  { id: "negocio", label: "Negocio" },
  { id: "correo", label: "Correo del banco" },
  { id: "celulares", label: "Celulares" },
  { id: "cuentas", label: "Dónde recibes" },
  { id: "whatsapp", label: "WhatsApp autorizados" },
];

export function SettingsView() {
  const me = useMe();
  // Las secciones se pintan después de la guarda de sesión: el navegador ya intentó saltar al ancla.
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className="grid items-start gap-6 pt-2 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Ajustes" className="sticky top-24 hidden lg:block">
        <ul className="grid gap-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="flex h-11 items-center rounded-2xl px-4 font-medium text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid min-w-0 gap-2.5">
        {me.data?.business ? <BusinessSection key={me.data.business.id} business={me.data.business} /> : null}
        <GmailSection />
        <DevicesSection />
        <AccountsSection />
        <MembersSection />
        <ButtonLink href="/avisos" variant="soft" className="lg:hidden">
          Ver avisos del banco
        </ButtonLink>
        {DEV_TOOLS ? (
          <ButtonLink href="/laboratorio" variant="soft" className="lg:hidden">
            Abrir laboratorio
          </ButtonLink>
        ) : null}
      </div>
    </div>
  );
}

function Section({ id, title, text, children, action }: { id: string; title: string; text: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-panel bg-card p-5 sm:p-8">
      <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 max-w-prose text-pretty text-ink-soft">{text}</p>
      <div className="mt-5">{children}</div>
      {action ? <div className="mt-5 flex flex-wrap gap-2">{action}</div> : null}
    </section>
  );
}

const Rows = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-line">{children}</ul>;
const RowsSkeleton = () => (
  <div className="grid gap-3">
    <Skeleton className="h-14" />
    <Skeleton className="h-14" />
  </div>
);
const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-2xl bg-paper px-4 py-3.5 text-ink-soft">{children}</p>;

function BusinessSection({ business }: { business: Business }) {
  const [name, setName] = useState(business.name);
  const [holder, setHolder] = useState(business.holderName ?? "");
  const save = useUpdateBusiness();
  const dirty = name.trim() !== business.name || holder.trim() !== (business.holderName ?? "");
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate({ name: name.trim(), holderName: holder.trim() || null }, { onSuccess: () => toast("Cambios guardados") });
  }
  return (
    <Section id="negocio" title="Negocio" text="El titular nos ayuda a reconocer los comprobantes que sí son para ti.">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <Field label="Nombre del negocio" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Titular de las cuentas" maxLength={80} placeholder="Como aparece en el banco" value={holder} onChange={(e) => setHolder(e.target.value)} />
        <Button type="submit" disabled={!dirty} loading={save.isPending} className="md:w-fit">
          Guardar cambios
        </Button>
      </form>
    </Section>
  );
}

function GmailSection() {
  const me = useMe();
  const banks = useBanks();
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const gmail = me.data?.gmail;
  async function connect() {
    setBusy(true);
    const problem = await connectGmail("/ajustes#correo");
    setBusy(false);
    if (problem) toast(problem, "error");
  }
  return (
    <Section
      id="correo"
      title="Correo del banco"
      text="Leemos solo los correos de tus bancos para confirmar los pagos. No enviamos ni borramos nada."
      action={
        <Button variant={gmail?.connected ? "soft" : "primary"} loading={busy} onClick={connect}>
          <GmailLogo /> {gmail?.connected ? "Reconectar" : "Conectar Gmail"}
        </Button>
      }
    >
      {gmail?.connected ? (
        <div className="rounded-2xl bg-emerald-100 px-4 py-3.5 text-emerald-950">
          <p className="truncate font-medium">{gmail.email ?? "Gmail conectado"}</p>
          <p className="text-sm">Revisado {timeAgo(gmail.lastSyncAt, now)}</p>
        </div>
      ) : (
        <Empty>Todavía no hay un Gmail conectado.</Empty>
      )}
      <p className="mt-5 text-sm font-medium">Bancos que reconocemos</p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
        {banks.isPending ? [104, 72, 92, 108, 84, 112].map((width, i) => <li key={i} style={{ width }}><Skeleton className="h-6" /></li>) : null}
        {banks.data?.map((b) => (
          <li key={b.key} className="flex items-center gap-2">
            <BankLogo bank={b} size="sm" /> {b.nombre}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function DevicesSection() {
  const { data } = useDevices();
  const now = useNow();
  return (
    <Section id="celulares" title="Celulares Android" text="Instala la app en el celular donde te llegan los avisos de Nequi, Daviplata o tu banco. Así confirmamos los pagos en segundos, aunque no lleguen por correo." action={<PairDevice />}>
      {!data ? (
        <RowsSkeleton />
      ) : data.length ? (
        <Rows>
          {data.map((d) => (
            <li key={d.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-paper">
                <Icon icon={SmartPhone01Icon} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{d.name}</p>
                <p className="text-sm text-ink-soft">
                  {d.lastEventAt ? `Último aviso ${timeAgo(d.lastEventAt, now)}` : "Todavía sin avisos"}
                  {d.lastTestAt ? `. Probado ${timeAgo(d.lastTestAt, now)}` : ""}
                </p>
              </div>
              <RemoveDevice id={d.id} />
            </li>
          ))}
        </Rows>
      ) : (
        <Empty>Ningún celular conectado. Sin celular solo vemos los pagos que tu banco avisa por correo.</Empty>
      )}
    </Section>
  );
}

function RemoveDevice({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const remove = useRemoveDevice();
  return (
    <>
      <Button size="sm" variant="danger" onClick={() => setOpen(true)} className="h-11">
        Desvincular
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Desvincular" desktop="origin" size="slim" footer={<Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(id, { onSuccess: () => { setOpen(false); toast("Celular desvinculado"); } })} className="w-full">Desvincular</Button>}>
        <p className="leading-relaxed text-ink-soft">Este celular deja de mandarnos los avisos de tu banco.</p>
      </Modal>
    </>
  );
}

function AccountsSection() {
  const { data } = useAccounts();
  const findBank = useFindBank();
  const remove = useRemoveAccount();
  return (
    <Section id="cuentas" title="Dónde recibes" text="Si agregas tus cuentas, te avisamos cuando un comprobante sea de una transferencia a otra cuenta." action={<AddAccount />}>
      {!data ? (
        <RowsSkeleton />
      ) : data.length ? (
        <Rows>
          {data.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
              <BankLogo bank={findBank(a.bankKey)} size="lg" />
              <p className="min-w-0 flex-1 truncate">
                <span className="font-medium">{findBank(a.bankKey)?.nombre ?? a.bankKey}</span>
                <span className="text-ink-soft">
                  {a.last4 ? ` termina en ${a.last4}` : ""}
                  {a.label ? `, ${a.label}` : ""}
                </span>
              </p>
              <Button variant="ghost" aria-label="Quitar esta cuenta" disabled={remove.isPending} onClick={() => remove.mutate(a.id, { onSuccess: () => toast("Cuenta quitada") })} className="w-11 px-0">
                <Icon icon={Delete02Icon} />
              </Button>
            </li>
          ))}
        </Rows>
      ) : (
        <Empty>No has agregado cuentas.</Empty>
      )}
    </Section>
  );
}

function AddAccount() {
  const [open, setOpen] = useState(false);
  const [bank, setBank] = useState<BankSelection>({});
  const [label, setLabel] = useState("");
  const add = useAddAccount();
  const [account] = toAccounts(bank);
  const change = (value: boolean) => {
    setOpen(value);
    if (value) {
      setBank({});
      setLabel("");
    }
  };
  return (
    <>
      <Button onClick={() => change(true)}>Agregar cuenta</Button>
      <Modal
        open={open}
        onOpenChange={change}
        title="Agregar cuenta"
        desktop="origin"
        footer={
          <Button disabled={!account || hasPartialDigits(bank)} loading={add.isPending} onClick={() => account && add.mutate({ ...account, label: label.trim() || null }, { onSuccess: () => { setOpen(false); toast("Cuenta agregada"); } })} className="w-full">
            Guardar
          </Button>
        }
      >
        <div className="grid gap-5 pb-1">
          <BankPicker value={bank} onChange={setBank} single />
          <Field label="Nombre para reconocerla (opcional)" maxLength={40} placeholder="Ahorros del local" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}

function MembersSection() {
  const { data } = useMembers();
  const toggle = useToggleMember();
  return (
    <Section
      id="whatsapp"
      title="WhatsApp autorizados"
      text="Solo estos números pueden mandarle comprobantes al bot."
      action={
        <>
          <AddMember />
          <OpenBot className={buttonClass("soft")} />
        </>
      }
    >
      {!data ? (
        <RowsSkeleton />
      ) : (
        <Rows>
          {data.map((m) => (
            <li key={m.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.name}</p>
                <p className="text-sm text-ink-soft tabular-nums">
                  {m.role === "OWNER" ? "Dueño" : "Cajero"}, {maskPhone(m.phone)}
                </p>
              </div>
              <Switch checked={m.active} disabled={toggle.isPending} onChange={(active) => toggle.mutate({ id: m.id, active })} label={`${m.name} puede mandar comprobantes`} />
            </li>
          ))}
        </Rows>
      )}
    </Section>
  );
}

function AddMember() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const add = useAddMember();
  const change = (value: boolean) => {
    setOpen(value);
    if (value) {
      setName("");
      setPhone("");
      setError(null);
    }
  };
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!isMobile(phone)) return setError(PHONE_ERROR);
    add.mutate({ name: name.trim(), phone, role: "CASHIER" }, { onSuccess: () => { setOpen(false); toast(`${name.trim()} ya puede mandar comprobantes`); }, onError: (err) => setError(errorText(err)) });
  }
  return (
    <>
      <Button onClick={() => change(true)}>
        <Icon icon={UserAdd01Icon} /> Agregar cajero
      </Button>
      <Modal open={open} onOpenChange={change} title="Agregar cajero" desktop="origin" size="slim" footer={<Button type="submit" form="nuevo-cajero" disabled={name.trim().length < 2} loading={add.isPending} className="w-full">Guardar</Button>}>
        <form id="nuevo-cajero" onSubmit={submit} className="grid gap-4 pb-1">
          <Field label="Nombre" maxLength={60} placeholder="Yurani Castaño" value={name} onChange={(e) => setName(e.target.value)} />
          <PhoneInput label="WhatsApp" value={phone} onChange={(v) => { setPhone(v); setError(null); }} error={error} />
        </form>
      </Modal>
    </>
  );
}
