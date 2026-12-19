import { Resend } from "resend";
import { APP_NAME, config } from "../config.js";

/** Manda el código de acceso. Sin llave y fuera de producción, sale en la consola. */
export async function sendOtpEmail(email: string, otp: string): Promise<void> {
  if (!config.RESEND_API_KEY) {
    if (config.NODE_ENV === "production") throw new Error("Falta RESEND_API_KEY");
    console.log(`\n  Código de acceso para ${email}: ${otp}\n`);
    return;
  }
  const { error } = await new Resend(config.RESEND_API_KEY).emails.send({
    from: config.EMAIL_FROM,
    to: email,
    subject: `${otp} es tu código de ${APP_NAME}`,
    text: `Tu código para entrar a ${APP_NAME} es ${otp}. Vence en 10 minutos. Si no lo pediste, ignora este correo.`,
    html: otpHtml(otp),
  });
  if (error) throw new Error(`Resend: ${error.name}`);
}

const otpHtml = (otp: string) => `<!doctype html>
<html lang="es"><body style="margin:0;background:#F3EFEB;padding:32px 16px;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;color:#1E1E1E">
<table role="presentation" align="center" width="100%" style="max-width:440px;background:#fff;border-radius:24px"><tr><td style="padding:36px 32px">
<p style="margin:0;font-size:18px;font-weight:700">${APP_NAME}</p>
<p style="margin:24px 0 0;font-size:16px;line-height:1.5">Escribe este código para entrar:</p>
<p style="margin:16px 0;padding:20px;background:#E0FF98;border-radius:16px;font-size:36px;font-weight:700;letter-spacing:10px;text-align:center">${otp}</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#625E66">Vence en 10 minutos. Si no lo pediste, ignora este correo.</p>
</td></tr></table></body></html>`;
