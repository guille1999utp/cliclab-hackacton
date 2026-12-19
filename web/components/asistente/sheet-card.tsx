"use client";

import { Download04Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { totalNote, type SheetOutput } from "@/lib/assistant";
import { cn } from "@/lib/cn";
import { formatBogota, formatCop } from "@/lib/format";
import { ArtifactCard } from "./artifact-card";
import { dayLabel } from "./chart-card";

type Column = SheetOutput["columnas"][number];
const isNumber = (c: Column) => c.tipo === "numero" || c.tipo === "plata" || c.tipo === "porcentaje";
const PREVIEW = 50;

function show(value: string | number | null, { tipo }: Column) {
  if (value === null || value === "") return <span className="text-ink-faint">Sin dato</span>;
  if (tipo === "plata") return formatCop(Number(value));
  if (tipo === "porcentaje") return `${String(value).replace(".", ",")} %`;
  if (tipo === "fecha") return formatBogota(String(value));
  if (tipo === "dia") return dayLabel(String(value));
  return value;
}

/** Hora de Bogotá escrita como UTC: Excel no sabe de zonas y la muestra tal cual. */
const excelDate = (iso: string) => new Date(new Date(iso).getTime() - 5 * 3_600_000);

async function download({ titulo, columnas, filas }: SheetOutput) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const header = columnas.map((c) => ({ value: c.titulo, fontWeight: "bold" as const, backgroundColor: "#E0FF98" }));
  const rows = filas.map((fila) =>
    fila.map((value, i) => {
      const { tipo } = columnas[i]!;
      if (value === null || value === "") return null;
      if (tipo === "plata") return { value: Number(value), type: Number, format: '"$"#,##0' };
      if (tipo === "porcentaje") return { value: Number(value) / 100, type: Number, format: "0.0%" };
      if (tipo === "numero") return { value: Number(value), type: Number, format: "0" };
      if (tipo === "fecha") return { value: excelDate(String(value)), type: Date, format: "dd/mm/yyyy hh:mm" };
      if (tipo === "dia") return { value: new Date(`${value}T00:00:00Z`), type: Date, format: "dd/mm/yyyy" };
      return { value: String(value), type: String };
    }),
  );
  const name = titulo.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\w ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "hoja";
  await writeExcelFile([header, ...rows], { columns: columnas.map((c) => ({ width: c.tipo === "texto" ? 24 : 17 })), stickyRowsCount: 1, sheet: "Pagos" }).toFile(`${name}.xlsx`);
}

export function SheetCard({ sheet }: { sheet: SheetOutput }) {
  const [busy, setBusy] = useState(false);
  const { columnas, filas, total } = sheet;
  async function save() {
    setBusy(true);
    try {
      await download(sheet);
    } catch {
      toast("No pudimos armar el Excel. Intenta otra vez.", "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ArtifactCard
      flush
      title={sheet.titulo}
      note={`${sheet.periodo}, ${totalNote(total)}`}
      action={
        filas.length ? (
          <Button variant="soft" size="sm" loading={busy} onClick={save} className="h-10">
            <Icon icon={Download04Icon} className="size-4.5" /> Excel
          </Button>
        ) : null
      }
    >
      {filas.length ? (
        <div tabIndex={0} role="region" aria-label={`Hoja: ${sheet.titulo}`} className="max-h-96 overflow-auto border-t border-line">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                {columnas.map((c) => (
                  <th key={c.titulo} scope="col" className={cn("sticky top-0 z-10 border-b border-line bg-card px-4 py-2.5 font-medium whitespace-nowrap text-ink-soft sm:px-5", isNumber(c) ? "text-right" : "text-left")}>{c.titulo}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.slice(0, PREVIEW).map((fila, i) => (
                <tr key={i} className="group">
                  {fila.map((value, j) => (
                    <td key={j} className={cn("max-w-60 truncate border-b border-line/70 px-4 py-2.5 whitespace-nowrap group-last:border-0 group-hover:bg-ink/3 sm:px-5", isNumber(columnas[j]!) && "text-right tabular-nums", columnas[j]!.tipo === "plata" && "font-medium", columnas[j]!.tipo === "dia" && "first-letter:uppercase")}>{show(value, columnas[j]!)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-4 pb-4 text-ink-soft sm:px-5">No hay pagos en ese tiempo.</p>
      )}
      {filas.length > PREVIEW || sheet.cortada ? <p className="border-t border-line px-4 py-3 text-sm text-ink-soft sm:px-5">{sheet.cortada ? `El Excel trae los ${filas.length} más recientes de ${total.pagos}.` : `Aquí ves ${PREVIEW}. El Excel trae los ${filas.length}.`}</p> : null}
    </ArtifactCard>
  );
}
