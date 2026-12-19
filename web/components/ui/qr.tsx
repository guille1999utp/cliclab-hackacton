import { encode } from "uqr";
import { cn } from "@/lib/cn";

const FINDER = 7;

/** Código QR de la marca: puntos redondos, esquinas suaves y el logo en el centro. */
export function Qr({ text, label, className }: { text: string; label: string; className?: string }) {
  // Corrección alta: el logo tapa el centro y se sigue leyendo.
  const { data, size } = encode(text, { ecc: "H", border: 0 });
  const corners = [[0, 0], [size - FINDER, 0], [0, size - FINDER]] as const;
  const hole = { from: (size - FINDER) / 2, to: (size + FINDER) / 2 };
  const isCorner = (x: number, y: number) => corners.some(([cx, cy]) => x >= cx && x < cx + FINDER && y >= cy && y < cy + FINDER);
  const isHole = (x: number, y: number) => x >= hole.from && x < hole.to && y >= hole.from && y < hole.to;

  let dots = "";
  data.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on && !isCorner(x, y) && !isHole(x, y)) dots += `M${x + 0.04} ${y + 0.5}a.46 .46 0 1 0 .92 0a.46 .46 0 1 0 -.92 0`;
    }),
  );

  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} className={cn("text-ink", className)}>
      <path d={dots} fill="currentColor" />
      {corners.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 0.5} y={y + 0.5} width="6" height="6" rx="1.9" fill="none" stroke="currentColor" />
          <rect x={x + 2} y={y + 2} width="3" height="3" rx="1" fill="currentColor" />
        </g>
      ))}
      <svg x={hole.from + 0.5} y={hole.from + 0.5} width="6" height="6" viewBox="0 0 40 40">
        <rect width="40" height="40" rx="12" fill="var(--color-indigo)" />
        <path d="M11.4 25a9.5 9.5 0 1 1 17.2 0Z" fill="var(--color-lime)" />
        <rect x="7" y="25" width="26" height="3.6" rx="1.8" fill="var(--color-paper)" />
      </svg>
    </svg>
  );
}
