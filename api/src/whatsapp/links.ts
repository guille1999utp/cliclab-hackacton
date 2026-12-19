import { config } from "../config.js";

// Todos los enlaces que el bot manda al panel de Kevin, en un solo sitio.

function web(path: string): string {
  return `${config.WEB_URL.replace(/\/+$/, "")}${path}`;
}

export const links = {
  register: () => web("/"),
  receiptHelp: () => web("/ayuda/comprobante"),
  paymentDetail: (paymentId: string) => web(`/pagos?detalle=${encodeURIComponent(paymentId)}`),
  suspiciousDetail: (attemptId: string) =>
    web(`/sospechosos?detalle=${encodeURIComponent(attemptId)}`),
};
