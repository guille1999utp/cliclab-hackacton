import type { BankNotice, Payment } from "@prisma/client";
import { Router } from "express";
import { events } from "../events.js";
import { sessionBusiness } from "../middleware/session.js";
import { JUST_IN_MS } from "./notices.js";
import { toIncoming } from "./serialize.js";

/**
 * El panel deja esta conexión abierta (Server-Sent Events). Cuando entra plata
 * recibe el dato para decirlo en voz alta sin otra consulta; cuando un pago solo
 * cambia de estado, `null`: hay algo que refrescar.
 */
export const liveRouter = Router();

const BEAT_MS = 15_000;
/** Se renueva seguido: así una sesión cerrada no se queda escuchando. */
const MAX_AGE_MS = 100_000;

// Una escucha por pestaña abierta: el aviso de fuga de Node no aplica.
events.setMaxListeners(0);

liveRouter.get("/live", (req, res) => {
  const { id } = sessionBusiness(req);
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
  res.write("retry: 1000\n\n");

  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const onIncome = ({ notice, payment }: { notice: BankNotice; payment: Payment }) => {
    if (notice.businessId !== id) return;
    const justIn = Date.now() - notice.receivedAt.getTime() < JUST_IN_MS;
    send(justIn ? toIncoming(notice, payment) : null);
  };
  const onPayment = ({ payment }: { payment: Payment }) => {
    if (payment.businessId === id) send(null);
  };
  events.on("notice.income", onIncome);
  events.on("payment.verified", onPayment);
  events.on("payment.not_found", onPayment);
  const beat = setInterval(() => res.write(":\n\n"), BEAT_MS);
  const end = setTimeout(() => res.end(), MAX_AGE_MS);

  res.on("close", () => {
    clearInterval(beat);
    clearTimeout(end);
    events.off("notice.income", onIncome);
    events.off("payment.verified", onPayment);
    events.off("payment.not_found", onPayment);
  });
});
