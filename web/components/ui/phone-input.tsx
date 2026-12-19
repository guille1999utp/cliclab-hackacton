"use client";

import { Combobox } from "@base-ui/react/combobox";
import { ArrowDown01Icon, Search01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { getCountryCallingCode, type CountryCode } from "libphonenumber-js/mobile";
import { createContext, useContext, useId, useMemo, useState, type ComponentProps } from "react";
import RPNInput from "react-phone-number-input/mobile";
import flags from "react-phone-number-input/flags";
import labels from "react-phone-number-input/locale/es.json";
import { cn } from "@/lib/cn";
import { useMediaQuery } from "@/lib/hooks";
import { clampMobile } from "@/lib/phone";
import { Icon } from "./icon";
import { Modal } from "./modal/modal";

const FIRST: CountryCode[] = ["CO", "VE", "EC", "PE", "PA", "MX", "US", "ES", "CL", "AR"];

interface PhoneInputProps {
  label: string;
  /** En formato internacional ("+573001234567") o vacío. */
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  big?: boolean;
  hideLabel?: boolean;
  autoFocus?: boolean;
}

/** La librería monta el selector y el campo por su cuenta: así les llega el tamaño y el país. */
const Shared = createContext<{ big: boolean; country: CountryCode }>({ big: false, country: "CO" });

/** Celular de cualquier país, con Colombia puesta. */
export function PhoneInput({ label, value, onChange, error, big = false, hideLabel = false, autoFocus }: PhoneInputProps) {
  const id = useId();
  const [country, setCountry] = useState<CountryCode>("CO");
  return (
    <div className="grid grid-cols-1 gap-2">
      <label htmlFor={id} className={cn("text-sm font-medium", hideLabel && "sr-only")}>
        {label}
      </label>
      <Shared value={{ big, country }}>
        <RPNInput
          id={id}
          value={value}
          onChange={(next) => onChange(next ?? "")}
          defaultCountry="CO"
          onCountryChange={(next) => next && setCountry(next)}
          international={false}
          addInternationalOption={false}
          smartCaret={false}
          labels={labels}
          countryOptionsOrder={[...FIRST, "|", "..."]}
          countrySelectComponent={CountrySelect}
          inputComponent={NumberInput}
          placeholder={country === "CO" ? "300 123 4567" : "Número de celular"}
          autoComplete="tel"
          autoFocus={autoFocus}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "flex w-full bg-(--field-fill) ring-1 ring-(--field-line) transition-shadow has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-indigo",
            big ? "h-16 rounded-[1.25rem]" : "h-12 rounded-field",
            error && "ring-2 ring-danger",
          )}
        />
      </Shared>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Lo que pase del largo de un celular de ese país no entra. */
function NumberInput({ className, onChange, ...rest }: ComponentProps<"input">) {
  const { big, country } = useContext(Shared);
  return (
    <input
      {...rest}
      type="tel"
      inputMode="tel"
      onChange={(e) => {
        const clamped = clampMobile(e.target.value, country);
        if (clamped !== e.target.value) {
          e.target.value = clamped;
          // Si la librería ve el mismo valor cree que se borró un dígito, y quita el último.
          if (clamped === rest.value) return;
        }
        onChange?.(e);
      }}
      className={cn("w-full min-w-0 flex-1 rounded-r-[inherit] bg-transparent text-ink outline-none placeholder:text-ink-faint focus-visible:outline-none", big ? "px-3.5 text-lg sm:px-4 sm:text-xl" : "px-3 text-base", className)}
    />
  );
}

interface Country {
  value: CountryCode;
  label: string;
  code: string;
}

interface CountrySelectProps {
  value?: CountryCode;
  options: { value?: CountryCode; label: string }[];
  onChange: (country: CountryCode) => void;
}

/** En computador, una lista que cuelga de la bandera; en el celular, pantalla completa. */
function CountrySelect({ value = "CO", options, onChange }: CountrySelectProps) {
  const narrow = useMediaQuery("(max-width: 767px)");
  const items = useMemo(() => options.flatMap((o): Country[] => (o.value ? [{ value: o.value, label: o.label, code: `+${getCountryCallingCode(o.value)}` }] : [])), [options]);
  const Picker = narrow ? FullscreenPicker : PopoverPicker;
  return <Picker items={items} value={value} onChange={onChange} />;
}

interface PickerProps {
  items: Country[];
  value: CountryCode;
  onChange: (country: CountryCode) => void;
}

const triggerClass = (big: boolean) =>
  cn("group/pais flex h-full shrink-0 items-center gap-2 rounded-l-[inherit] border-r border-line font-medium text-ink tabular-nums transition-colors hover:bg-ink/4", big ? "pr-3 pl-4 text-lg sm:pl-5 sm:text-xl" : "pr-2.5 pl-4 text-base");

function TriggerContent({ value }: { value: CountryCode }) {
  return (
    <>
      <Flag country={value} />+{getCountryCallingCode(value)}
      <Icon icon={ArrowDown01Icon} className="size-4 text-ink-soft transition-transform group-aria-expanded/pais:rotate-180" />
    </>
  );
}

const triggerLabel = (items: Country[], value: CountryCode) => `País: ${items.find((i) => i.value === value)?.label ?? value}. Cambiar`;

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const matches = (item: Country, query: string) => plain(`${item.label} ${item.code}`).includes(plain(query.trim()));

function PopoverPicker({ items, value, onChange }: PickerProps) {
  const { big } = useContext(Shared);
  return (
    <Combobox.Root items={items} value={items.find((i) => i.value === value) ?? null} onValueChange={(item) => item && onChange(item.value)} filter={matches}>
      <Combobox.Trigger aria-label={triggerLabel(items, value)} className={triggerClass(big)}>
        <TriggerContent value={value} />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner positionMethod="fixed" align="start" sideOffset={8} className="z-[180] outline-none">
          <Combobox.Popup className="flex max-h-[min(22rem,var(--available-height))] w-80 origin-(--transform-origin) flex-col overflow-hidden rounded-[1.5rem] bg-card text-ink shadow-raised ring-1 ring-line transition-[opacity,scale,filter] duration-200 ease-out-expo outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 data-starting-style:blur-sm">
            <div className="relative p-2">
              <Icon icon={Search01Icon} className="pointer-events-none absolute top-1/2 left-5 size-4.5 -translate-y-1/2 text-ink-soft" />
              <Combobox.Input placeholder="Buscar país" aria-label="Buscar país" className="h-11 w-full rounded-2xl bg-ink/5 pr-3 pl-10 text-base outline-none placeholder:text-ink-soft focus-visible:outline-none" />
            </div>
            <Combobox.Empty className="px-4 py-6 text-center text-ink-soft empty:hidden">No encontramos ese país.</Combobox.Empty>
            <Combobox.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
              {(item: Country) => (
                <Combobox.Item key={item.value} value={item} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[0.95rem] outline-none select-none data-highlighted:bg-ink/5 data-selected:font-medium">
                  <CountryRow item={item} selected={item.value === value} />
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

function FullscreenPicker({ items, value, onChange }: PickerProps) {
  const { big } = useContext(Shared);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const found = items.filter((item) => matches(item, query));
  return (
    <>
      <button type="button" aria-label={triggerLabel(items, value)} aria-haspopup="dialog" aria-expanded={open} onClick={() => { setQuery(""); setOpen(true); }} className={triggerClass(big)}>
        <TriggerContent value={value} />
      </button>
      <Modal open={open} onOpenChange={setOpen} title="¿De qué país es?" mobile="fullscreen" elevated bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="relative shrink-0">
          <Icon icon={Search01Icon} className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-soft" />
          <input autoFocus type="search" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar país" aria-label="Buscar país" className="h-13 w-full rounded-2xl bg-ink/5 pr-4 pl-12 text-base outline-none placeholder:text-ink-soft focus-visible:ring-2 focus-visible:ring-indigo focus-visible:outline-none" />
        </div>
        <ul aria-label="Países" className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))] [mask-image:linear-gradient(to_bottom,transparent,black_0.75rem)] pt-2">
          {found.map((item) => (
            <li key={item.value}>
              <button type="button" aria-pressed={item.value === value} onClick={() => { onChange(item.value); setOpen(false); }} className={cn("flex min-h-13 w-full items-center gap-3.5 rounded-2xl px-3.5 text-left text-base transition-colors active:bg-ink/8", item.value === value && "bg-lime font-medium")}>
                <CountryRow item={item} selected={item.value === value} />
              </button>
            </li>
          ))}
        </ul>
        {found.length ? null : <p className="absolute inset-x-0 top-1/3 text-center text-ink-soft">No encontramos ese país.</p>}
      </Modal>
    </>
  );
}

function CountryRow({ item, selected }: { item: Country; selected: boolean }) {
  return (
    <>
      <Flag country={item.value} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      <span className={cn("tabular-nums", selected ? "text-ink" : "text-ink-soft")}>{item.code}</span>
      {selected ? <Icon icon={Tick02Icon} className="size-4.5" /> : null}
    </>
  );
}

function Flag({ country }: { country: CountryCode }) {
  const Svg = flags[country];
  return <span aria-hidden className="flex h-4.5 w-6.5 shrink-0 overflow-hidden rounded-[0.3rem] bg-ink/10 [&>svg]:size-full [&>svg]:object-cover">{Svg ? <Svg title="" /> : null}</span>;
}
