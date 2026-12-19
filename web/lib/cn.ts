import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Los radios propios del tema: sin esto, `rounded-panel` no reemplaza a `rounded-xl`. */
const twMerge = extendTailwindMerge({ extend: { theme: { radius: ["panel", "field"] } } });

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
