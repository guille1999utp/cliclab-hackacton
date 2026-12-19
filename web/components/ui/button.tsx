import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "lime" | "soft" | "card" | "ghost" | "danger";
type Size = "md" | "lg" | "sm";

const VARIANT: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink/85",
  lime: "bg-lime text-ink hover:bg-lime-deep",
  soft: "bg-ink/6 text-ink hover:bg-ink/10",
  card: "bg-card text-ink hover:bg-card/85",
  ghost: "text-ink hover:bg-ink/6",
  danger: "bg-danger/8 text-danger hover:bg-danger/14",
};

const SIZE: Record<Size, string> = {
  sm: "h-9 gap-1.5 rounded-xl px-3.5 text-sm",
  md: "h-11 gap-2 rounded-2xl px-5 text-[0.95rem]",
  lg: "h-14 gap-2.5 rounded-2xl px-7 text-base",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(
    "group inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-[background-color,transform,opacity] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
    VARIANT[variant],
    SIZE[size],
    className,
  );

interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
  /** Spinner dentro del botón: el único lugar donde cabe uno. */
  loading?: boolean;
  children: ReactNode;
}

export function Button({ variant, size, loading = false, className, disabled, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading} className={buttonClass(variant, size, cn("relative", className))} {...rest}>
      <span className={cn("inline-flex items-center gap-[inherit]", loading && "invisible")}>{children}</span>
      {loading ? <span className="absolute size-5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : null}
    </button>
  );
}

export function ButtonLink({ variant, size, className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}
