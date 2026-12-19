import { APP_NAME } from "@/lib/config";
import { cn } from "@/lib/cn";

/** La moneda que entra por la ranura. `animated`: cae al aparecer. */
export function LogoMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("size-9 shrink-0", className)}>
      <defs>
        <clipPath id="ranura">
          <rect x="0" y="0" width="40" height="25" />
        </clipPath>
      </defs>
      <rect width="40" height="40" rx="12" fill="var(--color-indigo)" />
      <g clipPath="url(#ranura)">
        <circle cx="20" cy="21" r="9.5" fill="var(--color-lime)" className={animated ? "animate-[coin-in_0.9s_var(--ease-out-expo)_0.25s_both]" : undefined} />
      </g>
      <rect x="7" y="25" width="26" height="3.6" rx="1.8" fill="var(--color-paper)" />
    </svg>
  );
}

export function Logo({ className, animated }: { className?: string; animated?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark animated={animated} />
      <span className="font-display text-[1.45rem] leading-none font-bold tracking-[-0.045em]">{APP_NAME}</span>
    </span>
  );
}
