import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP } from "better-auth/plugins";
import { APP_NAME, config } from "./config.js";
import { prisma } from "./db.js";
import { sendOtpEmail } from "./mail/otp.js";

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

/**
 * Se entra solo con correo + código. Google está configurado únicamente para
 * vincular Gmail desde una sesión abierta (`linkSocial`): no crea usuarios.
 */
export const auth = betterAuth({
  appName: APP_NAME,
  baseURL: config.BETTER_AUTH_URL,
  secret: config.BETTER_AUTH_SECRET,
  trustedOrigins: [config.WEB_URL],
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  account: {
    accountLinking: { enabled: true, allowDifferentEmails: true },
  },
  socialProviders:
    config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: config.GOOGLE_CLIENT_ID,
            clientSecret: config.GOOGLE_CLIENT_SECRET,
            accessType: "offline",
            prompt: "consent",
            disableSignUp: true,
          },
        }
      : {},
  advanced: {
    // El panel reenvía /api/* y cada salto se suma a x-forwarded-for; con varias IP ahí no
    // se sabe cuál es y todos comparten el mismo límite. Vercel manda la de la persona aparte.
    ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"] },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 60 * 10,
      allowedAttempts: 5,
      // En un local o un evento, varias personas salen por la misma IP.
      rateLimit: { window: 60, max: 12 },
      storeOTP: "hashed",
      sendVerificationOTP: ({ email, otp }) => sendOtpEmail(email, otp),
    }),
  ],
});
