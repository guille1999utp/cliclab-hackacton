# SíEntró

Le dice a un comerciante, en segundos, si la plata de un comprobante de transferencia sí entró a su cuenta.

El cajero manda la foto del comprobante por WhatsApp. La IA la lee, el sistema la cruza con el aviso que manda el banco (correo, notificación o SMS) y el bot responde: **Verificado**, **Esperando al banco** o **Ya estaba registrado**.

| Carpeta | Qué es | Quién | Guía |
| --- | --- | --- | --- |
| `api/` | Express + Prisma: login, avisos del banco, motor de cruce | Kevin | [GUIA-API](guias/GUIA-API.md) |
| `api/src/{whatsapp,receipts,assistant}/` | Bot de WhatsApp y lectura de comprobantes | Guillermo | [GUIA-WHATSAPP](guias/GUIA-WHATSAPP.md) |
| `web/` | Panel del dueño, Next.js | Kevin | [GUIA-PANEL](guias/GUIA-PANEL.md) |
| `mobile/` | App Android que lee notificaciones y SMS del banco | Nicolás | [GUIA-APP](guias/GUIA-APP.md) y [GUIA-DISENO-APP](guias/GUIA-DISENO-APP.md) |

Antes de tocar código: [guias/PLAN.md](guias/PLAN.md).

## Correr en local

Necesitas Node 22 o más. Cada carpeta tiene su propio `package.json`.

**API** en `http://localhost:4000`:

```bash
cd api
cp .env.example .env   # pide los valores por el grupo, nunca por el repo
npm install
npm run dev
```

Sin `RESEND_API_KEY`, el código para entrar sale en la consola del API.

**Panel** en `http://localhost:3000`:

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

Para verlo con datos: registra un negocio y, en `api/`, corre `npx tsx scripts/sembrar-demo.ts tu@correo.com`.

## Reglas

- Cada quien en sus carpetas, todos en `main`. `git pull --rebase` antes de cada `push`.
- `api/prisma/schema.prisma`, `api/src/app.ts`, `api/src/config.ts` y `api/package.json` solo los cambia Kevin.
- Ningún `.env`, llave ni dato real de clientes entra al repo.
