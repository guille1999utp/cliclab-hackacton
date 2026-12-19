import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { type Request } from "express";
import helmet from "helmet";
import { assistantRouter } from "./assistant/router.js";
import { auth } from "./auth.js";
import { config } from "./config.js";
import { errorHandler, notFound } from "./lib/http-error.js";
import { requireSessionOrDevice } from "./middleware/session.js";
import { receiptsRouter } from "./receipts/router.js";
import { accountRouter } from "./routes/account.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { devicesRouter, phoneRouter } from "./routes/devices.js";
import { liveRouter } from "./routes/live.js";
import { noticesRouter } from "./routes/notices.js";
import { paymentsRouter } from "./routes/payments.js";
import { suspiciousRouter } from "./routes/suspicious.js";
import { uploadRouter } from "./routes/upload.js";
import { whatsappRouter } from "./whatsapp/router.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: config.WEB_URL, credentials: true }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Better Auth lee el cuerpo por su cuenta: va antes de express.json().
  app.all("/api/auth/*splat", toNodeHandler(auth));

  app.use(
    express.json({
      limit: "1mb",
      verify: (req, _res, buf) => {
        (req as Request).rawBody = buf;
      },
    }),
  );

  app.use("/webhooks", whatsappRouter);

  // Celular Android: vincularse va sin sesión y lo demás con su propio token.
  app.use("/api/v1", phoneRouter);

  // Rutas con sesión: el panel, o el celular con su token.
  app.use(
    "/api/v1",
    requireSessionOrDevice,
    accountRouter,
    dashboardRouter,
    paymentsRouter,
    suspiciousRouter,
    noticesRouter,
    liveRouter,
    devicesRouter,
    receiptsRouter,
    uploadRouter,
    assistantRouter,
  );

  app.use(() => {
    throw notFound("Esa ruta no existe.");
  });
  app.use(errorHandler);
  return app;
}
