import { createHmac } from "node:crypto";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

// config.ts exige estas variables al importarse. Valores de mentira, solo para las pruebas.
Object.assign(process.env, {
  DATABASE_URL: "postgresql://test@localhost/test",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  WEB_URL: "https://panel.test",
});

const { isValidKapsoSignature } = await import("../src/whatsapp/signature.js");
const { normalizeWebhook } = await import("../src/whatsapp/normalize.js");
const { isGreeting, asksToVerify } = await import("../src/whatsapp/intents.js");
const m = await import("../src/whatsapp/messages.js");
const { RecentSet } = await import("../src/whatsapp/recent-set.js");
const v = await import("../src/receipts/validate.js");
const d = await import("../src/receipts/duplicates.js");
const { isWrongDestination } = await import("../src/receipts/destination.js");
const { bankLabelFor } = await import("../src/receipts/bank-label.js");
const img = await import("../src/receipts/image.js");

describe("webhook de Kapso", () => {
  it("verifica la firma HMAC-SHA256 del cuerpo crudo", () => {
    const body = Buffer.from('{"a":1}');
    const sig = createHmac("sha256", "s3cret").update(body).digest("hex");
    expect(isValidKapsoSignature(body, sig, "s3cret")).toBe(true);
    expect(isValidKapsoSignature(body, sig, "otro")).toBe(false);
    expect(isValidKapsoSignature(body, undefined, "s3cret")).toBe(false);
    expect(isValidKapsoSignature(Buffer.from('{"a":2}'), sig, "s3cret")).toBe(false);
  });

  const item = (direction: string, type = "image") => ({
    message: {
      id: "wamid.1",
      timestamp: "1766160000",
      type,
      from: "+57 300 123 4567",
      image: { id: "m1", caption: "Carlos Pérez" },
      text: { body: "hola" },
      kapso: { direction, media_url: "https://api.kapso.ai/media/abc", media_data: { content_type: "image/jpeg" } },
    },
    conversation: { contact_name: "El Parce" },
    phone_number_id: "1",
  });

  it("normaliza un mensaje entrante", () => {
    const [x] = normalizeWebhook(item("inbound"), "whatsapp.message.received");
    expect(x).toMatchObject({
      from: "573001234567",
      type: "image",
      mediaUrl: "https://api.kapso.ai/media/abc",
      mimeType: "image/jpeg",
      caption: "Carlos Pérez",
    });
  });

  it("anti-bucle: descarta salientes y mensajes sin dirección", () => {
    expect(normalizeWebhook(item("outbound"))).toHaveLength(0);
    expect(normalizeWebhook({ message: { id: "x", from: "1", type: "text" } })).toHaveLength(0);
  });

  it("descarta otros eventos y abre los lotes", () => {
    expect(normalizeWebhook(item("inbound"), "whatsapp.message.sent")).toHaveLength(0);
    const batch = { type: "whatsapp.message.received", batch: true, data: [item("inbound"), item("outbound"), item("inbound", "text")] };
    expect(normalizeWebhook(batch)).toHaveLength(2);
  });

  it("acepta a quien oculta su número con nombre de usuario (solo id de usuario)", () => {
    const hidden = item("inbound");
    (hidden.message as Record<string, unknown>).from = null;
    (hidden.message as Record<string, unknown>).from_user_id = "CO.1709777464277602";
    const [x] = normalizeWebhook(hidden);
    expect(x).toMatchObject({ from: "", userId: "CO.1709777464277602", sharedPhone: null });
  });

  it("lee el número que compartieron con el botón, no un contacto reenviado", () => {
    const shared = (origin: string) => ({
      message: {
        id: "wamid.2",
        type: "contacts",
        from_user_id: "CO.1",
        contacts: [{ origin, phones: [{ phone: "+57 322 000 1111", wa_id: "573220001111" }] }],
        kapso: { direction: "inbound" },
      },
    });
    expect(normalizeWebhook(shared("contact_request"))[0]?.sharedPhone).toBe("573220001111");
    expect(normalizeWebhook(shared("other"))[0]?.sharedPhone).toBeNull();
  });
});

describe("destino del envío", async () => {
  const { destination } = await import("../src/whatsapp/kapso.js");
  it("celular en `to`, id de usuario en `recipient`", () => {
    expect(destination("573001234567")).toEqual({ to: "573001234567" });
    expect(destination("CO.1709777464277602")).toEqual({ recipient: "CO.1709777464277602" });
  });

  it("los avisos posteriores van al id de usuario si ya lo conocemos", async () => {
    const id = await import("../src/whatsapp/identity.js");
    id.forgetPhones();
    expect(id.addressForPhone("573220001111")).toBe("573220001111");
    id.rememberPhone("CO.1", "573220001111");
    expect(id.addressForPhone("573220001111")).toBe("CO.1");
  });
});

describe("intención del texto", () => {
  it.each(["Hola", "holaaaa!!", "Buenos días", "buenaaas vecina", "Qué más pues", "Aló"])("«%s» es saludo", (s) =>
    expect(isGreeting(s)).toBe(true),
  );
  it.each(["cuánto cuesta el tomate", "chao", "hola, necesito que me cuente cómo le fue con el pedido de ayer"])(
    "«%s» no es saludo",
    (s) => expect(isGreeting(s)).toBe(false),
  );
  it.each(["quiero verificar un pago", "¿le llegó la plata?", "revisa este nequi", "Bre-B"])("«%s» pide verificar", (s) =>
    expect(asksToVerify(s)).toBe(true),
  );
});

const reading = {
  whatISee: "pantalla de Nequi",
  isReceipt: true,
  readable: true,
  problem: null,
  completed: true,
  isTestMode: false,
  amountText: "$2,00",
  date: "2026-12-19",
  time: "15:42",
  reference: "M12345678",
  payerName: "CARLOS PEREZ",
  payeeName: null,
  originBank: "NEQUI",
  destinationBank: null,
  destinationAccount: "300***4821",
  confidence: 0.9,
};

describe("lectura del comprobante", () => {
  it("valida en el orden de la guía", () => {
    expect(v.validateReading({ ...reading, isReceipt: false, readable: false })?.kind).toBe("not_receipt");
    expect(v.validateReading({ ...reading, isReceipt: null })?.kind).toBe("unreadable");
    expect(v.validateReading({ ...reading, completed: false, isTestMode: true })?.kind).toBe("not_completed");
    expect(v.validateReading({ ...reading, isTestMode: true })?.kind).toBe("test_mode");
    expect(v.validateReading({ ...reading, amountText: "$0" })?.kind).toBe("no_amount");
    expect(v.validateReading(reading)).toBeNull();
  });

  it("$2,00 son 2 pesos y la hora queda en Bogotá", () => {
    const r = v.deriveReceipt(reading, { caption: null, receivedAt: new Date() });
    expect(r.amount).toBe(2);
    expect(r.occurredAt.toISOString()).toBe("2026-12-19T20:42:00.000Z");
    expect(r.minutePrecise).toBe(true);
    expect(r.destinationLast4).toBe("4821");
    expect(r.bankLabel).toBe("Nequi");
  });

  it("el pie de foto da el nombre solo si parece un nombre", () => {
    expect(v.deriveReceipt(reading, { caption: "Doña Rosa", receivedAt: new Date() }).payerName).toBe("Doña Rosa");
    expect(v.deriveReceipt(reading, { caption: "mesa 4", receivedAt: new Date() }).payerName).toBe("CARLOS PEREZ");
  });

  it("sin hora: mediodía; sin fecha: la llegada del mensaje", () => {
    const noTime = v.deriveOccurredAt("2026-12-19", null, new Date());
    expect(noTime.occurredAt.toISOString()).toBe("2026-12-19T17:00:00.000Z");
    expect(noTime.minutePrecise).toBe(false);
    const rec = new Date("2026-12-19T21:00:00Z");
    expect(v.deriveOccurredAt(null, "15:42", rec).occurredAt).toBe(rec);
  });

  it("últimos 4 del destino: solo *1234 o «terminada en»", () => {
    expect(v.destinationLast4("@davi123")).toBeNull();
    expect(v.destinationLast4("Cuenta terminada en 9912")).toBe("9912");
    expect(v.destinationLast4("1094887766")).toBeNull();
  });
});

describe("duplicados y otra cuenta", () => {
  it("normaliza referencias", () => {
    expect(d.normalizeReference(" m-123 45 ")).toBe("M12345");
    expect(d.normalizeReference("a1")).toBeNull();
  });

  it("nombres y bancos que se contradicen", () => {
    expect(d.namesContradict("CAR*** PÉR***", "Carlos Pérez")).toBe(false);
    expect(d.namesContradict("Ana Gómez", "Carlos Pérez")).toBe(true);
    expect(d.banksContradict("Nequi", "Bancolombia")).toBe(true);
    expect(d.banksContradict("NEQUI", "Nequi")).toBe(false);
    expect(d.banksContradict("Banco raro", "Nequi")).toBe(false);
  });

  it("otra cuenta solo con evidencia", () => {
    expect(isWrongDestination([], { destinationBank: "Bancolombia", destinationLast4: "1111" })).toBe(false);
    expect(isWrongDestination([{ bankKey: "NEQUI", last4: null }], { destinationBank: "Bancolombia", destinationLast4: null })).toBe(true);
    expect(isWrongDestination([{ bankKey: "DAVIVIENDA", last4: null }], { destinationBank: "DaviPlata", destinationLast4: null })).toBe(false);
    expect(isWrongDestination([{ bankKey: "NEQUI", last4: "4821" }], { destinationBank: null, destinationLast4: "1111" })).toBe(true);
    expect(isWrongDestination([{ bankKey: "NEQUI", last4: null }], { destinationBank: null, destinationLast4: "1111" })).toBe(false);
  });

  it("bankLabel con el nombre de bancos.json", () => {
    expect(bankLabelFor("Bancolombia S.A.")).toBe("Bancolombia");
    expect(bankLabelFor("Banco Davivienda")).toBe("Davivienda");
    expect(bankLabelFor("Daviplata")).toBe("DaviPlata");
    expect(bankLabelFor("Coopcentral")).toBe("Coopcentral");
  });
});

describe("mensajes", () => {
  const view = { amount: 45000, payerName: null, bankLabel: "Nequi", occurredAt: new Date("2026-12-19T20:42:00Z"), reference: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" };

  it("⏳ con datos, referencia recortada, tip del nombre y enlace al detalle", () => {
    const p = m.pending("pay1", view);
    if (p.kind !== "card") throw new Error("esperaba tarjeta");
    expect(p.button.url).toBe("https://panel.test/pagos?detalle=pay1");
    expect(p.body).toContain("$45.000");
    expect(p.body).toContain("19 dic 2026, 3:42 p. m.");
    expect(p.body).toContain("…QRSTUVWXYZ");
    expect(p.footer).toBe("Tip: escribe el nombre del cliente en la foto");
  });

  it("aprobado a mano nunca dice que el banco confirmó", () => {
    const c = m.verified("x", view, { manual: true });
    if (c.kind !== "card") throw new Error("esperaba tarjeta");
    expect(c.header).toBe("✅ Pago verificado a mano");
    expect(c.body).not.toMatch(/banco ya/);
  });

  it("nombra lo que vio cuando no es comprobante", () => {
    const c = m.readingErrors.notReceipt("Un plato de comida.");
    if (c.kind !== "card") throw new Error("esperaba tarjeta");
    expect(c.body).toBe("Lo que veo es un plato de comida, no la pantalla de un banco.");
  });

  it("respeta los límites de WhatsApp", () => {
    for (const c of [m.unregisteredNumber(), m.formatErrors.document(), m.readingErrors.unreadable("borrosa"), m.notConfirmed("x", view)]) {
      if (c.kind !== "card") continue;
      expect(c.header.length).toBeLessThanOrEqual(60);
      expect((c.footer ?? "").length).toBeLessThanOrEqual(60);
      expect(c.button.text.length).toBeLessThanOrEqual(20);
    }
  });
});

describe("imagen", () => {
  it("reconoce el formato por los bytes y achica para la IA", async () => {
    const png = await sharp({ create: { width: 3000, height: 1000, channels: 3, background: "#fff" } }).png().toBuffer();
    expect(img.sniffImage(png)).toBe("png");
    expect(img.sniffImage(Buffer.from("GIF89a-----------"))).toBe("gif");
    expect(img.sniffImage(Buffer.from("%PDF-1.7 hello world"))).toBe("unknown");
    const ai = await img.imageForAi(png);
    const meta = await sharp(ai.bytes).metadata();
    expect(meta.width).toBe(1568);
    expect(meta.format).toBe("jpeg");
  });

  it("RecentSet olvida lo más viejo", () => {
    const s = new RecentSet(2);
    expect(s.seen("a")).toBe(false);
    expect(s.seen("a")).toBe(true);
    s.add("b");
    s.add("c");
    expect(s.has("a")).toBe(false);
  });
});
