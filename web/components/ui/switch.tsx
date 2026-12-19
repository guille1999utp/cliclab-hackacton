"use client";

import { Switch as Base } from "@base-ui/react/switch";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "./icon";

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Base.Root
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      aria-label={label}
      className="group relative flex h-8 w-13 shrink-0 cursor-pointer items-center rounded-full bg-ink/20 p-1 transition-colors duration-300 after:absolute after:-inset-1.5 data-checked:bg-ink data-disabled:cursor-default data-disabled:opacity-50"
    >
      <Base.Thumb className="grid size-6 place-items-center rounded-full bg-card text-ink shadow-sm transition-[translate,background-color] duration-300 ease-out-expo data-checked:translate-x-5 data-checked:bg-lime">
        <Icon icon={Tick02Icon} strokeWidth={2.6} className="size-3.5 scale-50 opacity-0 transition-[scale,opacity] duration-200 group-data-checked:scale-100 group-data-checked:opacity-100" />
      </Base.Thumb>
    </Base.Root>
  );
}
