# Para la IA que ayude en este repo

1. Lee `guias/PLAN.md` entero y después la guía de tu frente. El contrato de la API (§7), el contrato interno (§7.1) y los estados (§8) son ley.
2. Trabaja solo en las carpetas de tu persona:
   - Guillermo: `api/src/whatsapp/`, `api/src/receipts/`, `api/src/assistant/`.
   - Nicolás: `mobile/`.
   - Kevin: el resto de `api/` y `web/`.
3. No cambies `api/prisma/schema.prisma`, `api/src/app.ts`, `api/src/config.ts` ni `api/package.json` si no eres de Kevin: pídelo por el grupo. Los routers de Guillermo ya están montados en `app.ts`.
4. Nunca escribas llaves, tokens, textos de avisos ni datos de clientes en el código, los logs o los commits.
5. Textos de la interfaz en español de Colombia, tuteando, frases cortas. Nombres del código en inglés.
6. Antes de subir: `npm run typecheck` y `npm test` en `api/`; `npm run build` en `web/`.
7. Los imports del API llevan `.js` al final (ESM): `import { prisma } from "../db.js"`.
