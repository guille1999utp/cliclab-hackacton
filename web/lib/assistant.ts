import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UIMessage } from "ai";
import { toast } from "@/components/ui/toast";
import { api, errorText } from "./api";
import { formatCop } from "./format";
import type { Payment, ReceiptVerdict, SuspiciousAttempt } from "./types";

export interface Chat {
  id: string;
  title: string;
  lastMessageAt: string;
}
export interface ChatThread {
  id: string;
  title: string;
  messages: UIMessage[];
  helpful: Record<string, boolean>;
}

const CHATS = ["chats"];

export const useChats = () => useQuery({ queryKey: CHATS, queryFn: () => api.get<{ data: Chat[] }>("/assistant/chats").then((r) => r.data) });

/** Se pide cada vez que se abre: lo que se siguió hablando no pasa por esta caché. */
export const useChatThread = (id: string | null) =>
  useQuery({ queryKey: ["chat", id], queryFn: () => api.get<ChatThread>(`/assistant/chats/${id}`), enabled: Boolean(id), gcTime: 0, staleTime: Infinity, retry: false });

export function useDeleteChat() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/assistant/chats/${id}`),
    onSuccess: () => client.invalidateQueries({ queryKey: CHATS }),
    onError: (err) => toast(errorText(err), "error"),
  });
}

export const rateAnswer = (id: string, helpful: boolean | null) => api.put(`/assistant/messages/${id}/helpful`, { helpful });

/** Un comprobante dentro del chat: ya pasó por `POST /receipts` y aquí viaja el resultado. */
export const RECEIPT_PART = "data-comprobante";
export interface ReceiptPart extends Pick<ReceiptVerdict, "outcome" | "payment" | "amount" | "destination" | "text"> {
  /** Solo mientras la pestaña está abierta. */
  preview?: string;
}

export interface ToolPart {
  type: "dynamic-tool";
  toolName: string;
  toolCallId: string;
  state: "input-streaming" | "input-available" | "approval-requested" | "approval-responded" | "output-available" | "output-error" | "output-denied";
  output?: unknown;
  approval?: { id: string; approved?: boolean; reason?: string; requestReason?: string };
}

export const isTool = (part: UIMessage["parts"][number]): part is UIMessage["parts"][number] & ToolPart => part.type === "dynamic-tool";
export const textOf = (message: UIMessage) => message.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("\n\n").trim();

/** Lo que devuelve cada herramienta (api/src/assistant/read-tools.ts). */
export interface Amount {
  plata: number;
  pagos: number;
}
/** `plata` suma todo lo que se ve; `entro`, solo lo que llegó al banco. */
export interface Totals extends Amount {
  entro: number;
}
export interface SummaryOutput {
  periodo: string;
  desde: string | null;
  hasta: string | null;
  entro: Amount & { ticketPromedio: number };
  porEstado: Record<"VERIFIED" | "PENDING" | "UNCONFIRMED" | "NOT_FOUND", Amount>;
  sospechosos: { sinRevisar: number; total: number; plataSinRevisar: number };
  comparacion: { contra: string; plata: number; pagos: number; cambioPlata: number | null; cambioPagos: number | null; diferencia: number } | null;
  porBanco: (Amount & { nombre: string; antes: number })[];
}
export interface ChartOutput {
  titulo: string;
  periodo: string;
  agrupar: "hora" | "dia" | "dia_de_la_semana" | "mes" | "banco" | "cliente" | "cajero" | "estado";
  medida: "plata" | "pagos";
  tiempo: boolean;
  total: Totals;
  data: (Amount & { nombre: string })[];
}
export interface PaymentsOutput {
  periodo: string;
  desde: string | null;
  hasta: string | null;
  total: number;
  plata: number;
  entro: number;
  pagos: Payment[];
}
export interface SheetOutput {
  titulo: string;
  periodo: string;
  columnas: { titulo: string; tipo: "texto" | "numero" | "plata" | "porcentaje" | "fecha" | "dia" }[];
  filas: (string | number | null)[][];
  total: Totals;
  cortada: boolean;
}
export interface AttemptsOutput {
  total: number;
  plata: number;
  intentos: SuspiciousAttempt[];
}
export interface NoticesOutput {
  total: number;
  plata: number;
  avisos: { id: string; banco: string | null; canal: string; monto: number | null; quien: string | null; llego: string; conComprobante: boolean; pagoId: string | null }[];
}
export interface BusinessOutput {
  negocio: string;
  gmail: { conectado: boolean; correo: string | null; ultimaRevision: string | null };
  celulares: { nombre: string; ultimoAviso: string | null }[];
  cuentas: { id: string; banco: string; bancoClave: string; ultimos4: string | null; etiqueta: string | null }[];
  cajeros: { id: string; nombre: string; celular: string; esDueno: boolean; activo: boolean }[];
}

interface ToolLabel {
  doing: string;
  done: string;
  write?: boolean;
}
/** Lo que se lee mientras trabaja y lo que queda escrito al terminar. */
export const TOOLS: Record<string, ToolLabel> = {
  resumen: { doing: "Sumando tus pagos", done: "Sumé tus pagos" },
  grafica: { doing: "Armando la gráfica", done: "Armé la gráfica" },
  buscar_pagos: { doing: "Buscando los pagos", done: "Busqué los pagos" },
  ver_pago: { doing: "Abriendo el pago", done: "Revisé el pago" },
  hoja: { doing: "Armando la hoja", done: "Armé la hoja" },
  sospechosos: { doing: "Mirando los sospechosos", done: "Miré los sospechosos" },
  avisos_del_banco: { doing: "Leyendo los avisos del banco", done: "Leí los avisos del banco" },
  mi_negocio: { doing: "Mirando tu negocio", done: "Miré tu negocio" },
  revisar_correo: { doing: "Revisando tu correo", done: "Revisé tu correo" },
  aprobar_pagos: { doing: "Verificando", done: "Verificado", write: true },
  registrar_ingreso: { doing: "Registrando el ingreso", done: "Ingreso registrado", write: true },
  borrar_ingreso_manual: { doing: "Borrando el ingreso", done: "Ingreso borrado", write: true },
  resolver_sospechosos: { doing: "Cerrando los sospechosos", done: "Sospechosos revisados", write: true },
  agregar_cajero: { doing: "Agregando al cajero", done: "Cajero agregado", write: true },
  cambiar_cajero: { doing: "Cambiando al cajero", done: "Cajero actualizado", write: true },
  agregar_cuenta: { doing: "Agregando la cuenta", done: "Cuenta agregada", write: true },
  quitar_cuenta: { doing: "Quitando la cuenta", done: "Cuenta quitada", write: true },
  cambiar_negocio: { doing: "Cambiando los datos", done: "Datos actualizados", write: true },
};
export const toolLabel = (name: string): ToolLabel => TOOLS[name] ?? { doing: "Trabajando", done: "Listo" };

/** El total nunca suma como plata lo que no entró. */
export function totalNote({ pagos, plata, entro }: Totals): string {
  const count = `${pagos} ${pagos === 1 ? "pago" : "pagos"}`;
  if (entro === plata) return `${count} por ${formatCop(plata)}`;
  return entro ? `${count}, entraron ${formatCop(entro)}` : `${count} por ${formatCop(plata)} que no han entrado`;
}
