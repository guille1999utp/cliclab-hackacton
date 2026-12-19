"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Seis casillas sobre un solo `<input>` invisible: así pegar, borrar y el
 * autollenado del celular funcionan como en cualquier campo.
 */
export function CodeInput({ value, onChange, onComplete, invalid, disabled }: { value: string; onChange: (value: string) => void; onComplete: (value: string) => void; invalid?: boolean; disabled?: boolean }) {
  const [focused, setFocused] = useState(false);
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        Código de 6 dígitos
      </label>
      <input
        id={id}
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        value={value}
        disabled={disabled}
        aria-invalid={invalid}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(next);
          if (next.length === 6 && next !== value) onComplete(next);
        }}
        className="absolute inset-0 z-10 w-full cursor-text opacity-0"
      />
      <div aria-hidden className="grid grid-cols-6 gap-2 sm:gap-2.5">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "grid aspect-[4/5] max-h-18 w-full place-items-center rounded-field bg-(--field-fill) font-display text-3xl font-semibold tabular-nums ring-1 ring-(--field-line) transition-[box-shadow,transform] duration-200",
              value[i] && "ring-ink/30",
              focused && i === Math.min(value.length, 5) && "scale-[1.04] ring-2 ring-indigo",
              invalid && "ring-2 ring-danger",
            )}
          >
            {value[i] ? <span className="animate-rise [animation-duration:350ms]">{value[i]}</span> : null}
          </span>
        ))}
      </div>
    </div>
  );
}
