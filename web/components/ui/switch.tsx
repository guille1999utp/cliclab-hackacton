"use client";

import { Switch as Base } from "@base-ui/react/switch";

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Base.Root
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      aria-label={label}
      className="relative h-7 w-12 shrink-0 rounded-full bg-ink/15 transition-colors duration-300 data-checked:bg-ink data-disabled:opacity-50"
    >
      <Base.Thumb className="block size-5.5 translate-x-[3px] rounded-full bg-card shadow-sm transition-transform duration-300 ease-out-expo data-checked:translate-x-[23px] data-checked:bg-lime" />
    </Base.Root>
  );
}
