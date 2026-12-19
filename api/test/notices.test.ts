import { describe, expect, it } from "vitest";
import { header, isSpoofed, messageText } from "../src/gmail/message.js";
import { checkText } from "../src/notices/guards.js";
import { bankForPush, bankForSms, looksLikeMovement, phoneNoticeIds, phoneReceivedAt } from "../src/notices/phone.js";
import { findTimeText, reconcileAmount, resolveOccurredAt } from "../src/notices/reconcile.js";

describe("guardas de texto", () => {
  const check = (body: string, subject: string | null = null, bankKey = "BANCOLOMBIA") => checkText({ subject, body, bankKey });

  it.each([
    ["Recibiste una transferencia por $45.000 de JUAN PEREZ", null, "INCOME"],
    ["JUAN PEREZ te envió $2.000", null, "INCOME"],
    ["Hola, tu extracto está listo. Pago mínimo $192.082", "Extracto de tu tarjeta", "STATEMENT_OR_BILL"],
    ["Recibiste $10.000", "Recordatorio de pago", "STATEMENT_OR_BILL"],
    ["Enviaste $20.000 a MARIA", null, "OUTGOING"],
    ["Enviaste $20.000 a MARIA, que recibiste ayer", null, "OUTGOING"],
    ["Compra aprobada por $30.000 en TIENDA", null, "OUTGOING"],
    ["Tu código de seguridad es 123456", null, "SECURITY_OR_CODE"],
    ["Aprovecha este descuento", null, "MARKETING"],
  ] as const)("%s (%s) → %s", (body, subject, expected) => expect(check(body, subject)).toBe(expected));

  it("el pie de un correo no bota un ingreso claro", () => {
    expect(check("Recibiste $45.000. Nunca te pediremos tu clave dinámica. Conoce la promoción de compra con tarjeta.")).toBe("INCOME");
    expect(check("Abono por $45.000 en tu cuenta. No compartas tu código de seguridad.")).toBe("UNKNOWN");
  });

  it("la venta de una pasarela no es una compra del dueño", () => {
    expect(check("Pago aprobado: compra por $50.000", null, "WOMPI")).toBe("UNKNOWN");
  });
});

describe("reconcileAmount", () => {
  it.each([
    ["$45.000", "Recibiste $45.000 de JUAN", 45000],
    ["45000", "Recibiste $45.000,00 de JUAN", 45000],
    ["$99.000", "Recibiste $45.000 de JUAN. Línea 6013430000", 45000],
    ["2500", "Te enviaron 25,00", 25],
    [null, "abono por valor de 12.500 el 2026-12-19", 12500],
    [null, "llegaron 1.500.000 a tu cuenta", 1500000],
    ["$1", "Recibiste $1", 1],
    ["$45.000", "te llegó plata", null],
  ])("%s en «%s» → %s", (ai, text, expected) => expect(reconcileAmount(ai, text)).toBe(expected));
});

describe("resolveOccurredAt", () => {
  const at = (time: string, day = "2026-12-19") => new Date(`${day}T${time}-05:00`);

  it.each([
    ["a las 3:42", at("15:43:00"), at("15:42:00")],
    ["19/12/2026 15:42:10", at("15:43:00"), at("15:42:10")],
    ["3:42 a. m.", at("15:43:00"), at("03:42:00")],
    ["12:05", at("00:06:00"), at("00:05:00")],
    ["12:05", at("12:06:00"), at("12:05:00")],
    ["11:59 p.m.", at("00:01:00"), at("23:59:00", "2026-12-18")],
    ["3:50", at("15:43:00"), at("15:50:00")],
    ["4:30", at("15:43:00"), at("04:30:00")],
  ])("%s", (text, receivedAt, expected) => expect(resolveOccurredAt(text, receivedAt)).toEqual(expected));

  it("sin hora es null", () => {
    expect(resolveOccurredAt(null, new Date())).toBeNull();
    expect(resolveOccurredAt("19 de diciembre de 2026", new Date())).toBeNull();
  });

  it("findTimeText no confunde un horario de atención", () => {
    expect(findTimeText("Recibiste $45.000 a las 3:42 p. m.")).toBe("3:42 p. m");
    expect(findTimeText("el 19/12/2026 15:42:10 en tu cuenta")).toBe("15:42:10");
    expect(findTimeText("Te atendemos de 8:00 a 18:00")).toBeNull();
  });
});

describe("avisos del celular", () => {
  it("reconoce el banco de una notificación", () => {
    expect(bankForPush("dato-privado", "Nequi")).toBe("NEQUI");
    expect(bankForPush("com.otra.version", "Mi Bancolombia")).toBe("BANCOLOMBIA");
    expect(bankForPush("com.whatsapp", "WhatsApp")).toBeNull();
    expect(bankForPush(undefined, "Numero")).toBeNull();
  });

  it("reconoce el banco de un SMS", () => {
    expect(bankForSms("dato-privado", "Recibiste $1.000")).toBe("BANCOLOMBIA");
    expect(bankForSms("dato-privado", "Davivienda: abono por $1.000")).toBe("DAVIVIENDA");
    expect(bankForSms("dato-privado", "DaviPlata: recibiste $1.000")).toBe("DAVIPLATA");
    expect(bankForSms("99999", "Bancolombia: recibiste $1.000 desde Nequi")).toBe("BANCOLOMBIA");
    expect(bankForSms("99999", "Tu pedido va en camino")).toBeNull();
  });

  it("un banco apagado no se lee ni se confunde con otro", () => {
    expect(bankForSms("dato-privado", "BBVA: abono por $1.000")).toBeNull();
    expect(bankForSms("99999", "Movii: recibiste $1.000 desde Nequi")).toBeNull();
    expect(bankForPush("dato-privado", "BBVA")).toBeNull();
  });

  it("un SMS desde un número de celular nunca es de un banco", () => {
    expect(bankForSms("+573001234567", "Nequi: recibiste $50.000")).toBeNull();
  });

  it("separa movimientos de publicidad", () => {
    expect(looksLikeMovement("Nequi: Recibiste $2.000. JUAN te envió $2.000", "Nequi")).toBe(true);
    expect(looksLikeMovement("Nequi: Aprovecha tu crédito preaprobado", "Nequi")).toBe(false);
  });

  it("la hora del celular solo vale si es de hace rato", () => {
    const now = new Date("2026-12-19T20:00:00Z");
    const ago = (ms: number) => new Date(now.getTime() - ms);
    expect(phoneReceivedAt(ago(10 * 60_000).toISOString(), now)).toEqual(ago(10 * 60_000));
    for (const value of [undefined, "ayer", ago(60_000).toISOString(), ago(-60_000).toISOString(), ago(8 * 86_400_000).toISOString()]) {
      expect(phoneReceivedAt(value, now)).toEqual(now);
    }
  });

  it("el mismo texto en franjas vecinas comparte id", () => {
    const first = phoneNoticeIds("Recibiste  $2.000", new Date("2026-12-19T20:02:59Z"));
    const second = phoneNoticeIds("Recibiste $2.000", new Date("2026-12-19T20:03:01Z"));
    expect(second.sameAs).toContain(first.providerId);
  });
});

describe("correo de Gmail", () => {
  const b64 = (text: string) => Buffer.from(text).toString("base64url");
  const message = (plain: string | null, html: string, auth = "mx.google.com; dmarc=pass") => ({
    payload: {
      mimeType: "multipart/alternative",
      headers: [{ name: "from", value: "Bancolombia <a@dato-privado>" }, { name: "Authentication-Results", value: auth }],
      parts: [...(plain === null ? [] : [{ mimeType: "text/plain", body: { data: b64(plain) } }]), { mimeType: "text/html", body: { data: b64(html) } }],
    },
  });

  it("prefiere el texto plano y, si no sirve, el HTML", () => {
    expect(messageText(message("Recibiste $45.000", "<p>otro</p>"))).toBe("Recibiste $45.000");
    expect(messageText(message("Mira este correo en HTML", "<p>Recibiste <b>$45.000</b></p>"))).toBe("Recibiste $45.000");
    expect(messageText(message(null, "<p>Recibiste $1</p>"))).toBe("Recibiste $1");
  });

  it("detecta un remitente falsificado", () => {
    expect(header(message("", ""), "From")).toContain("bancolombia");
    expect(isSpoofed(message("", ""))).toBe(false);
    expect(isSpoofed(message("", "", "mx.google.com; dmarc=fail (p=NONE)"))).toBe(true);
  });
});
