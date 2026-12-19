export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "SíEntró";
export const DEV_TOOLS = process.env.NEXT_PUBLIC_DEV_TOOLS === "true";

/** WhatsApp del bot (57…). Vacío mientras Guillermo no tenga el número. */
export const BOT_PHONE = process.env.NEXT_PUBLIC_BOT_PHONE || "";
export const botUrl = BOT_PHONE ? `https://wa.me/${BOT_PHONE}?text=hola` : null;

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
