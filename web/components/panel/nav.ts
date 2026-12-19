import { AiChat02Icon, Alert02Icon, Home09Icon, MailReceive01Icon, MoneyReceive02Icon, Settings02Icon, TestTube01Icon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { DEV_TOOLS } from "@/lib/config";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: IconSvgElement;
  /** No cabe en la barra de abajo del celular; se llega desde Ajustes. */
  desktopOnly?: boolean;
  /** Ocupa justo el alto de la pantalla: se desplaza lo de adentro, no la página. */
  fill?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/inicio", label: "Inicio", description: "Lo que va entrando hoy", icon: Home09Icon },
  { href: "/pagos", label: "Pagos", description: "Cada pago con su veredicto", icon: MoneyReceive02Icon },
  { href: "/asistente", label: "Asistente", description: "Pregunta o pide lo que necesites", icon: AiChat02Icon, fill: true },
  { href: "/sospechosos", label: "Sospechosos", description: "Comprobantes para mirar con calma", icon: Alert02Icon },
  { href: "/avisos", label: "Avisos", description: "Lo que mandó tu banco", icon: MailReceive01Icon, desktopOnly: true },
  { href: "/ajustes", label: "Ajustes", description: "Tu negocio y tus conexiones", icon: Settings02Icon },
  ...(DEV_TOOLS ? [{ href: "/laboratorio", label: "Laboratorio", description: "Simula un aviso del banco", icon: TestTube01Icon, desktopOnly: true }] : []),
];
