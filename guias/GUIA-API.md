# Guía del API · Kevin

> Para Kevin y su IA. Antes lee `PLAN.md` entero: modelo de datos (sección 6), contrato de la API (7), contrato interno con el bot (7.1) y estados (8). Esta guía dice cómo construir el API: login con código por correo, lectura de Gmail, lectura de avisos con IA, vinculación del celular Android y sus avisos, motor de cruce, barrido de vencidos y los endpoints del panel.

## 1. Tu frente en una frase

Eres el dueño del API y de la verdad: quién es el usuario, qué avisos mandó el banco, qué pago quedó verificado y por qué. El bot (Guillermo), la app Android (Nicolás) y el panel (tú mismo) leen y escriben a través de lo que expones. El API va antes que el panel: el bot y la app dependen de él.

## 2. Qué es tuyo

Todo `api/` salvo `api/src/whatsapp/`, `api/src/receipts/` y `api/src/assistant/`. En particular, los archivos compartidos los cambias solo tú: `prisma/schema.prisma`, `src/app.ts`, `src/config.ts`, `package.json`.

```
api/
  prisma/schema.prisma
  fixtures/
    emails/           correos .eml de bancos, anonimizados
    receipts/         capturas de comprobantes, anonimizadas
  src/
    index.ts          arranca el server y los jobs
    app.ts            Express: helmet, cors, rutas, errores
    config.ts         lee y valida el .env con zod (falla al arrancar si falta algo)
    db.ts
    events.ts
    auth.ts           Better Auth
    lib/money.ts  lib/time.ts  lib/http-error.ts
    ai/client.ts
    banks/catalog.ts  lee la tabla Bank al arrancar y resuelve el banco de un remitente
    gmail/client.ts   gmail/sync.ts
    notices/extract.ts  notices/guards.ts  notices/ingest.ts
    matching/index.ts  matching/lock.ts  matching/sweep.ts
    jobs/index.ts     setInterval de cada job con su candado
    routes/*.ts       un archivo por recurso del contrato
    whatsapp/  receipts/  assistant/    ← de Guillermo
```

## 3. Arranque (8:00–8:30, antes que nada)

Lo primero que subes, para que los otros dos arranquen sin esperarte:
1. `npm init`, TypeScript, Express 5, `tsx watch src/index.ts`, `GET /health` → `{ ok: true }`.
2. Prisma con **todas** las tablas de `PLAN.md` §6 y la primera migración contra Supabase.
3. `.env.example` con todas las claves de `PLAN.md` §9, vacías.
4. Las firmas de `PLAN.md` §7.1, aunque por dentro lancen `new Error("TODO")`. Así Guillermo programa contra ellas.
5. `lib/money.ts` y `lib/time.ts` completos con sus pruebas (son cortos y los usan todos).
6. Catálogo de bancos en la tabla `Bank` (remitentes, números y apps de cada banco). Es privado: no va en el repositorio ni en estas guías. Se carga con `npx tsx scripts/cargar-bancos.ts ../privado/bancos.json` y el API lo lee al arrancar.

Commit: `Esqueleto del API con esquema y contratos`.

## 4. Cuentas y llaves

**Supabase:** proyecto nuevo, región São Paulo o us-east.
- `DATABASE_URL` = pooler (puerto 6543) con `?pgbouncer=true&connection_limit=5`.
- `DIRECT_URL` = conexión directa (5432), para migrar.
- Storage: bucket privado `receipts` (lo usa Guillermo).

**Resend:** una llave (`RESEND_API_KEY`) y un dominio verificado para `EMAIL_FROM`. Con el remitente de prueba `onboarding@resend.dev` solo llegan correos al dueño de la cuenta de Resend: para el jurado hace falta dominio.

**Google Cloud** (solo para leer Gmail, no para entrar)**:** proyecto nuevo.
1. Habilita **Gmail API**.
2. Pantalla de consentimiento: tipo **Externo**, estado **Testing**. En «Usuarios de prueba» agrega los Gmail del equipo y el del jurado si va a probar. En Testing, solo esos correos pueden **conectar su Gmail** (máximo 100; al panel entra cualquiera con su código) y el permiso de Gmail vence a los 7 días, que para el hackathon sobra.
3. Permisos: `openid`, `email`, `profile`, `https://www.googleapis.com/auth/gmail.readonly`.
4. Credencial «ID de cliente OAuth», tipo Aplicación web:
   - Orígenes: `http://localhost:3000` y el dominio del panel en producción.
   - URI de redirección: `http://localhost:3000/api/auth/callback/google` y `https://<panel>/api/auth/callback/google`.
   - El callback va al **panel**, no al API: el panel reenvía `/api/*` al API (ver §5).

**Gemini:** `GOOGLE_GENERATIVE_AI_API_KEY` de Google AI Studio. `AI_MODEL=gemini-3.5-flash-lite` (lee un aviso en 1,3 s).

**Publicado:**

| Qué | Dónde | Dirección |
|---|---|---|
| API | Railway, proyecto `sientro`, servicio `api` (raíz `/api`, arranque `npm run start:prod`, salud `/health`, región Virginia) | `https://api-production-f8d0e9ed.up.railway.app` |
| Panel | Vercel, proyecto `cliclab-hackacton` (raíz `web`) | `https://sientro.vercel.app` |

- El API se publica solo con cada cambio en `main`. `WEB_URL` y `BETTER_AUTH_URL` apuntan al dominio del panel; las demás variables son las del `.env`.
- Vercel publica la rama `sientro` de una copia del repo. Para subir el panel: `git push vercel main:sientro`. El dominio anterior, `cliclab-hackacton.vercel.app`, redirige al nuevo.
- Webhook del bot en Kapso: `https://api-production-f8d0e9ed.up.railway.app/webhooks/kapso`. La app usa esa misma dirección en `EXPO_PUBLIC_API_URL`.

## 5. Autenticación con Better Auth

- `auth.ts`: `betterAuth` con el adaptador de Prisma y el plugin `emailOTP`:
  - código de 6 dígitos, vence en 10 minutos, máximo 5 intentos, guardado como hash;
  - `sendVerificationOTP` manda el correo con Resend. Sin `RESEND_API_KEY` y fuera de producción, escribe el código en la consola;
  - no hay registro aparte: si el correo no existe, `signIn.emailOtp` crea el usuario.
- **Google no sirve para entrar.** Está en `socialProviders.google` con `disableSignUp: true`, y se usa solo desde una sesión abierta con `authClient.linkSocial({ provider: "google", scopes: ["https://www.googleapis.com/auth/gmail.readonly"] })`. `accountLinking.allowDifferentEmails: true`, porque el Gmail del banco puede ser otro correo.
  - `accessType: "offline"` y `prompt: "consent"`: sin esto Google no entrega el refresh token y la lectura de Gmail muere a la hora.
- `baseURL` = `BETTER_AUTH_URL` (el origen público del **panel**) y `trustedOrigins` = `[WEB_URL]`.
- Monta el handler en `app.all("/api/auth/*splat", toNodeHandler(auth))` **antes** de `express.json()`, o el login se rompe.
- Las tablas las genera el CLI de Better Auth. Revisa el diff del esquema antes de migrar: el CLI reescribe el archivo y puede borrar cosas que no son suyas.
- Middleware `requireSession`: `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`. Si no hay sesión → `401 UNAUTHORIZED`. Si la hay, pone `req.user` y `req.business` (puede ser `null` antes del onboarding).
- **Token de Gmail:** `auth.api.getAccessToken({ body: { providerId: "google", userId } })` devuelve un access token vigente y lo refresca solo. Si falla con `invalid_grant`, el permiso se perdió: `gmail.connected = false` y el panel muestra «Reconectar Gmail».
- Al terminar el login, si el usuario no tiene `Business`, el panel lo manda a `/bienvenida`.
- `GET /me` responde `gmail.connected` mirando si hay fila de `account` con `providerId = "google"` y el permiso de Gmail. `Business.gmailEmail` se llena la primera vez que se lee el buzón (`users.getProfile`).

**Por qué el rewrite:** el panel (`localhost:3000`) reenvía `/api/*` al API (`localhost:4000`). Para el navegador todo es el mismo origen: la cookie de sesión es de primera parte y no hay CORS. En producción igual: el panel reenvía al dominio de Railway.

## 6. Lectura de Gmail

### 6.1 El job `gmailSync`

- Corre cada `GMAIL_SYNC_SECONDS` (1). Lee a la vez todos los `Business` con Gmail conectado; si un buzón falla, descansa 5 s y va doblando hasta 2 min. En tu computador sube el número: si tu API local lee el correo antes que el publicado, el panel publicado se entera 2 s después.
- **Candado** en memoria por job: si la vuelta anterior sigue corriendo, esta se salta.
- Por negocio:
  1. Token con `getAccessToken`.
  2. Query: `from:(<dominios y direcciones de emailSenders de la tabla Bank, separados por OR>) after:<cursor en segundos unix>`.
     - Cursor = `gmailCursorAt` menos 2 minutos, para no perder nada en el borde.
     - Primera vez: las últimas 24 horas (así el panel ya tiene datos al entrar).
  3. `users.messages.list` con `maxResults: 50`. Para cada id que no esté ya en `BankNotice` (`@@unique([businessId, providerId])`):
     - `users.messages.get` con `format: "full"`.
     - **Remitente de verdad:** cabecera `From`. Confírmalo en código con la tabla `Bank` (§6.2): la query de Gmail no basta.
     - **Cuerpo:** la primera parte `text/plain`; si no hay, el `text/html` convertido a texto (`html-to-text`).
     - **Hora de llegada:** `internalDate` del mensaje, **nunca** la hora del job.
     - Pásalo a `ingestNotice` (§7).
  4. `gmailCursorAt` = el `internalDate` más reciente procesado; `gmailLastSyncAt = now`.
- Errores:
  - 401 o `invalid_grant` → marca el negocio desconectado y sigue con el siguiente.
  - 429 o 5xx → se reintenta en la vuelta siguiente.
  - Nunca dejes que un negocio tumbe el job entero.
- `POST /api/v1/gmail/sync` corre la vuelta solo para el negocio de la sesión (botón «Revisar ahora» del panel).

### 6.2 Identificar el banco del remitente

`banks/catalog.ts`:
- `bankForSender(from)` saca la dirección de `"Nombre <a@b.com>"` y la pasa a minúsculas.
- Para cada banco y cada entrada de `emailSenders`:
  - Si la entrada tiene `@`, la dirección tiene que ser **igual**.
  - Si no, es un dominio: coincide si el dominio del remitente es igual o **termina en** `"." + entrada` (`alertas@an.dominio-del-banco.com` coincide con `dominio-del-banco.com`).
- Devuelve `bankKey` o `null`. Con `null`, el correo se ignora: es la defensa contra un correo falso que dice ser del banco.

El banco del aviso **siempre sale del remitente**, nunca de lo que diga la IA.

## 7. Leer un aviso del banco

`notices/ingest.ts` → `ingestNotice({ businessId, channel, providerId, bankKey, subject, body, receivedAt, deviceId? })`:

```
1. ¿ya existe providerId? → fin (idempotencia)
2. guardas de texto (§7.2) → si dice que no es ingreso: guardar IGNORED sin llamar a la IA
3. IA (§7.1) → datos
4. reconciliar monto (§7.3) y hora (§7.4)
5. guardas otra vez sobre lo que dijo la IA
6. guardar BankNotice (UNMATCHED si es ingreso; IGNORED si no)
7. withBusinessLock(businessId): cruzar (§8.2)
```

### 7.1 Esquema de la IA para avisos

Texto de entrada: `"Asunto: {subject}\n\n{body}"`, recortado a 6.000 caracteres. Agrega una línea de contexto con la hora de llegada en Bogotá (`Llegó el 2026-12-19 a las 15:42, hora de Colombia`), porque los bancos escriben la hora sin a. m./p. m.

Todos los campos obligatorios y `nullable`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `kind` | `INCOME_RECEIVED`, `STATEMENT_OR_BILL`, `OUTGOING`, `SECURITY_OR_CODE`, `MARKETING`, `OTHER` | qué clase de correo es |
| `isIncome` | boolean | `true` solo si dice que **le llegó plata** al dueño del buzón |
| `amountText` | string \| null | el monto **tal como aparece en el texto** |
| `occurredAtText` | string \| null | fecha y hora del movimiento como las escribe el banco |
| `payerName` | string \| null | quien envió la plata |
| `reference` | string \| null | |
| `accountLast4` | string \| null | últimos dígitos de la cuenta que **recibió** |
| `confidence` | number | 0 a 1 |

Lo que el prompt debe dejar claro (con tus palabras):
1. Un extracto, una factura, el «pago mínimo», un recordatorio de vencimiento o «recibimos tu pago» **no son ingresos**.
2. «Enviaste», «transferiste», «pagaste», «compra aprobada» son **salidas**.
3. Códigos de seguridad, alertas de inicio de sesión y publicidad no son ingresos.
4. Teléfonos del pie, NIT, años y horas no son montos.
5. No inventar datos que no estén en el texto.

### 7.2 Guardas en código (antes y después de la IA)

Normaliza el texto: minúsculas, sin tildes. Revisa en este orden:

| Orden | Señal | Resultado |
| --- | --- | --- |
| 1 | El asunto dice extracto, estado de cuenta, pago mínimo, fecha límite, recordatorio, vencimiento, en mora, cuota de manejo | no es ingreso (`STATEMENT_OR_BILL`) |
| 2 | Dice que el dueño pagó o envió: «enviaste», «transferiste», «pagaste», «realizaste un pago», «compra», «retiro», «envío de plata exitoso» | no es ingreso (`OUTGOING`) |
| 3 | Dice claramente que llegó plata: «recibiste», «te enviaron», «te llegó», «abono a tu cuenta», «consignación recibida», «recibiste un pago», «te transfirieron» | sí es ingreso: pasa a la IA |
| 4 | Código de seguridad, clave, OTP, inicio de sesión | `SECURITY_OR_CODE` |
| 5 | Promoción, oferta, descuento, cupo, crédito preaprobado | `MARKETING` |

Después de la IA: si `kind` no es `INCOME_RECEIVED`, o el monto quedó vacío, el aviso queda `isIncome = false`, `IGNORED`. Si la guarda 2 dispara, gana la guarda aunque la IA diga ingreso.

Las pasarelas (Wompi, Bold) avisan una **venta** al comercio: eso sí es ingreso aunque diga «pago aprobado».

### 7.3 El monto

- `parseCop(text)` en `lib/money.ts`:
  - Un punto o coma final seguido de **1 o 2 dígitos** son centavos. Cualquier otro punto o coma es separador de miles.
  - `"25,00"` → 25 · `"25.000,20"` → 25000.2 · `"$1.500.000,00"` → 1500000 · `"150.000"` → 150000 · `"11,222,000"` → 11222000.
  - Resultado ≤ 0 → `null`.
- `reconcileAmount(aiText, fullText)`: si el monto que dio la IA **no aparece** en el texto del correo, busca en el texto, en este orden:
  1. un número con `$` o `COP` delante;
  2. un número justo después de «recibiste», «te enviaron» o «por valor de»;
  3. un número con separador de miles.
- Los montos pequeños ($1, $2) son pagos reales de prueba: no se descartan por chicos.

### 7.4 La hora

- Si el texto trae hora («a las 3:42», «hora 15:42», fecha y hora juntas), arma los candidatos: esa hora y +12 h (por la falta de a. m./p. m.), el día de llegada y el anterior.
- Descarta los que queden **más de 15 minutos después** de `receivedAt` y quédate con el más cercano a la llegada. `occurredAtStated = true`.
- Si no trae hora: `occurredAt = receivedAt`, `occurredAtStated = false`.
- Todo en Bogotá, UTC-5 fijo. Un ISO sin desfase se toma como `-05:00`; nunca como `Z`.

Lo normal es que el correo llegue entre 2 segundos y 2 minutos después del pago; ocasionalmente, hasta 5 minutos.

## 8. El motor de cruce

### 8.1 Reglas base (valen en las dos direcciones)

1. **Monto exacto** al centavo. Sin tolerancia.
2. **Mismo día calendario en Bogotá** (`bogotaDayRange`: de 05:00 UTC a 05:00 UTC del día siguiente).
3. **Referencia:** si las dos existen y son iguales (normalizadas), gana sin mirar la hora. Si las dos existen y son distintas, ese candidato queda **descartado**.
4. **Destino:** si el pago tiene `destinationLast4` y el aviso `accountLast4`, y los dos tienen al menos 3 dígitos, tienen que terminar igual. Solo impide un cruce; nunca lo exige.
5. **Desempate:** la `occurredAt` más cercana.
6. Un aviso se pega a **un solo** pago (`paymentId`).

### 8.2 Llega un aviso (`ingestNotice`, paso 7)

Dentro de `withBusinessLock`:
1. Busca pagos `PENDING` con `origin = WHATSAPP` o `MANUAL` que cumplan §8.1. Si hay → **verificar**: `status = VERIFIED`, `verifiedAt = now`, `notice.status = MATCHED`, `notice.paymentId`, llenar los campos vacíos del pago con los del aviso (`payerName`, `reference`). Emite `payment.verified` con `via: "notice"`.
2. Si no hay, busca pagos `NOT_FOUND` de los últimos 7 días cuya `occurredAt` sea anterior a la hora en que se marcaron más 2 minutos. Si cuadra → verificar igual, cerrar el `SuspiciousAttempt` `NOT_FOUND` como `RESOLVED` con la nota «El aviso del banco llegó tarde y confirmó el pago» y emitir `payment.verified`.
3. Si nada cuadra → crea un **pago `PENDING` con `origin = BANK`** con los datos del aviso y pégale el aviso. Es el «Sin comprobante» del panel: el banco avisó y nadie ha mandado la foto. Así el tablero muestra la plata real aunque no haya comprobante.

### 8.3 Llega un comprobante (lo llama Guillermo)

- `findBankPaymentForReceipt(businessId, { amount, occurredAt, reference, destinationLast4 })`: pagos `PENDING` + `origin = BANK` con las reglas de §8.1. Devuelve el mejor o `null`.
- `verifyWithBankPayment(bankPaymentId, receipt)`: le pone al pago los datos del comprobante (`receiptSha256`, `receiptPath`, `reportedBy*`, `waMessageId`, `payerName` si faltaba) y lo deja `VERIFIED`. **No** emite evento: Guillermo responde directo.
- `matchPayment(paymentId)`: busca un `BankNotice` `UNMATCHED`, `isIncome`, que cumpla §8.1. Si lo hay, verifica (sin evento) y devuelve el pago actualizado.

### 8.4 Barrido de vencidos (`notFoundSweep`, cada 60 s)

- **Candidatos:** pagos `PENDING` con `origin = WHATSAPP` creados hace más de `NOT_FOUND_AFTER_MINUTES` y menos de 48 h. Máximo 200 por vuelta.
- Por cada uno:
  1. **Cobertura:** si el negocio no tiene Gmail conectado, o no ha recibido ningún aviso de banco en 30 días, **no lo marques**. Sin forma de confirmar, acusar sería injusto.
  2. Un último `matchPayment`.
  3. Si sigue sin aviso: `status = NOT_FOUND`, crea `SuspiciousAttempt` `NOT_FOUND`, `channel = ENGINE`, `paymentId`, `reason = "Pasaron {n} minutos y el banco no reportó este pago."`. Emite `payment.not_found`.
- Para la demo, `NOT_FOUND_AFTER_MINUTES=3`; en serio serían 15–30.

### 8.5 La cola por negocio

`withBusinessLock(businessId, fn)`: un `Map<businessId, Promise>` que encadena las funciones. Sin esto, un comprobante y un aviso que llegan en el mismo segundo pueden crear dos pagos de la misma plata. Un solo proceso, así que en memoria basta.

## 9. Endpoints del panel

Todos detrás de `requireSession`. El negocio siempre sale de la sesión. Validación con zod; error con el formato de `PLAN.md` §7.

| Ruta | Detalle |
| --- | --- |
| `GET /me` | también `gmail.connected` y `gmail.lastSyncAt` |
| `POST /onboarding` | normaliza el WhatsApp con `normalizePhone` (celular de cualquier país, en dígitos con indicativo; sin indicativo se asume Colombia). `409 PHONE_TAKEN` si el número ya es de otro negocio. Crea `Business` + `Member` `OWNER` + cuentas |
| `GET /dashboard?date=` | el día por defecto es **hoy en Bogotá**. `received` = suma de `VERIFIED`. `byHour` agrupa por hora de Bogotá. `phones` = cuántos `Device` sin revocar y el `lastEventAt` más reciente. Todo lo calcula el API: el panel no suma nada |
| `GET /dashboard/insights` | Lo de varios días para las gráficas de Inicio: ayer a esta misma hora, 14 días, bancos, quién más paga, comprobantes confirmados y pagos por día y hora. Solo suma lo que entró; `missing` es lo que mostraron y no entró |
| `GET /payments` | filtros: `status` (`VERIFIED`, `PENDING`, `NOT_FOUND`, `UNCONFIRMED` = PENDING+BANK), `q` (nombre, referencia o monto exacto), `from`/`to` (días en Bogotá), `bank` (claves de `GET /banks` separadas por coma), `min`/`max` (pesos enteros, incluidos). Orden `occurredAt desc`. `pageSize` por defecto 12, máximo 50. `totals` se calcula sobre **todo** el filtro, no solo la página. `totals.amount` y `totals.received` son solo lo que entró por el banco (`VERIFIED` + `UNCONFIRMED`); `count` es toda la lista |
| `GET /payments/:id` | con sus `notices` y `suspicious`, y `receiptUrl = /api/v1/payments/:id/receipt` si tiene imagen |
| `POST /payments/:id/approve` | solo `PENDING` o `NOT_FOUND`. Queda `VERIFIED`, cierra sus intentos `NOT_FOUND` como `RESOLVED`. Emite `payment.verified` con `via: "manual"` |
| `GET /suspicious` | `totals.amount` = suma de los montos de los intentos `OPEN` |
| `POST /suspicious/:id/resolve` | `RESOLVED` (era legítimo) o `DISMISSED` (descartado), con nota opcional |
| `POST /receipts` | comprobante subido desde el panel. El cuerpo es la imagen (máx. 10 MB). Responde `{ outcome, payment, amount, title, text, tip, certain, destination }` con `outcome`: `VERIFIED`, `PENDING`, `DUPLICATE`, `WRONG_DESTINATION`, `ATTACHED` o `REJECTED`. Pasa por `receipts/review.ts`, el mismo camino del bot |
| `GET /live` | Server-Sent Events. En `notice.income` manda `{ id, amount, payerName, bankLabel }`; en `payment.verified` y `payment.not_found`, `null`. Se renueva cada 100 s |
| `GET /notices/incoming` | ingresos guardados después de `after` y recibidos hace 10 min o menos. Sin `after` solo devuelve el cursor |
| `GET /notices` | incluye los `IGNORED` con su `kind`, para mostrar qué se descartó y por qué |
| `POST /dev/notice` | crea un aviso `SIMULATED` con `providerId = "sim-" + uuid`, `receivedAt = now` y corre §8.2. Responde con el aviso y el pago que tocó. **Solo** si `ENABLE_DEV_TOOLS=true` |

**Para la demo:** `POST /dev/notice` es el plan B si el correo del banco tarda. También sirve para que Guillermo pruebe y para revisar el panel sin transferir.

### Asistente del panel

`api/src/assistant/`. Lee y actúa con las mismas funciones del panel: nunca hace cuentas por su lado ni inventa cifras. Modelo: el mismo de los avisos (`gemini-3.5-flash-lite`).

| Ruta | Qué hace |
|---|---|
| `POST /assistant/transcribe` | Nota de voz (WAV de 16 kHz, hasta 90 s) a texto, con el mismo modelo. El audio no se guarda |
| `GET /assistant/chats` | Conversaciones de la persona |
| `GET /assistant/chats/:id` | Mensajes de una |
| `POST /assistant/chats/:id/messages` | Manda un mensaje o contesta una tarjeta. Responde por partes (streaming) |
| `DELETE /assistant/chats/:id` | La borra |

- Todo lo que cambia datos (registrar, verificar, borrar) sale primero en una tarjeta y solo corre cuando la persona acepta, con el botón o escribiendo «sí».
- Los totales suman lo que entró: verificados y sin comprobante.
- Para ver comparaciones con un negocio de prueba: `npx tsx scripts/sembrar-historia.ts correo@del.dueño 45`.

## 10. Avisos desde el celular Android (MVP)

La app de Nicolás (`GUIA-APP.md`) lee en el celular del negocio las notificaciones de las apps de los bancos y sus SMS, y te los manda. Aquí entra lo que no avisa por correo: casi todo Nequi y Daviplata.

### 10.1 Vincular el celular

Tablas `Device` y `PairingCode` de `PLAN.md` §6.

- `POST /devices/pairing-code` (sesión):
  - borra el código sin usar del negocio;
  - crea uno nuevo con `crypto.randomInt(0, 1_000_000)` rellenado a 6 dígitos y `expiresAt = ahora + 10 min`;
  - responde `{ code, expiresAt }`.
- `POST /devices/pair` (sin sesión) con `{ code, name }`:
  - **Límite:** 5 intentos por minuto por IP, con un mapa en memoria. Pasado el límite, `429`.
  - **Código malo:** no existe, ya se usó o venció → `400 INVALID_CODE` «Ese código no sirve o ya venció. Pide uno nuevo en el panel.»
  - **Código bueno:** marca `usedAt` y crea el `Device`.
    - Token: `"dv_" + randomBytes(32).toString("base64url")`.
    - Guarda solo `tokenHash = sha256(token)`; el token en claro sale **una sola vez**, en esta respuesta.
  - **Responde** `{ deviceToken, business:{ name }, webUrl: WEB_URL, capture }`, donde `capture` se arma de la tabla `Bank`:
    - `smsSenders` = unión de los `smsSenders`;
    - `smsKeywords` = unión de los `smsKeywords`;
    - `packages` = unión de los `appsAndroid`;
    - `bankNames` = los `nombre`.
- Middleware `requireDevice`: lee `Authorization: Bearer …`, calcula el hash y busca un `Device` con `revokedAt = null`. Si no hay → `401 DEVICE_REVOKED`. Si lo hay, deja `req.device`.
- `GET /devices/me` (`requireDevice`) → `{ business:{name}, lastEventAt, lastNotice, capture }`. `lastNotice` es el último `BankNotice` con `isIncome` de ese `deviceId`, así: `{ amount, bankName, receivedAt, paymentStatus, paymentOrigin }`.
- `DELETE /devices/me` (`requireDevice`) y `DELETE /devices/:id` (sesión) → `revokedAt = ahora`.
- `GET /devices` (sesión) → los no revocados, con `name`, `createdAt`, `lastEventAt` y `lastTestAt`. Para la tarjeta del panel.

### 10.2 `POST /ingest/phone`

Con `requireDevice`. Cuerpo validado con zod: `{ source: "sms"|"push"|"test", sender: string, app?: string, text: string (máx. 2.000), receivedAt?: string }`.

1. **Prueba:** `source = "test"` → `lastTestAt = ahora`, responde `{ ok: true, test: true }`. No crea nada más.
2. **La hora:** sin `receivedAt`, inválida, en el futuro o de hace menos de 2 min → ahora. Más de 7 días atrás → ahora. Si no, la que mandó el celular: así un aviso que se reintentó sin señal conserva su hora real.
3. **El banco:**
   - `push`: por `app` contra los `appsAndroid`; si no, el `sender` (nombre de la app) contra `nombre` y `smsKeywords`, como palabra entera.
   - `sms`: el `sender` en `smsSenders`. Un código corto puede ser de varios bancos (pasa con tres): desempata con el nombre del banco dentro del texto. Sin remitente conocido, la palabra del banco en el texto.
   - Sin banco → `{ ok: true, ignored: "NOT_A_BANK" }`.
4. **Notificación que no es un movimiento:**
   - Aplica solo a `push`: quita el «App:» del inicio y busca alguna de estas raíces, en minúsculas y sin tildes: `$`, `plata`, `dinero`, `pesos`, `cop`, `abon`, `recib`, `lleg`, `envi`, `mand`, `transf`, `consign`, `deposit`, `pag`, `compra`, `retir`, `saldo`, `cobr`, `debit`, `credit`, `bre-b`, `breb`, `llave`, `movimiento`.
   - Si no hay ninguna → `{ ok: true, ignored: "NOT_A_MOVEMENT" }`.
5. **Repetidos:**
   - `hash = sha256(texto con espacios colapsados).slice(0, 32)` y `franja = floor(receivedAt / 3 min)`.
   - Si ya hay un aviso del negocio con `providerId` `hash:franja-1`, `hash:franja` o `hash:franja+1` → `{ ok: true, ignored: "REPEATED" }`.
   - Si no, `providerId = hash:franja`. Así se cubren la cola del celular que reintenta y dos celulares del negocio con la misma notificación.
6. **IA:** `ingestNotice({ businessId, channel: source === "push" ? "PUSH" : "SMS", providerId, bankKey, subject: null, body: text, receivedAt, deviceId })`. Usa el mismo esquema y las mismas guardas del correo (§7).
   - Las notificaciones casi nunca traen la hora del pago: `occurredAt = null`, `occurredAtStated = false`, y el cruce usa `receivedAt`.
   - Un «Enviaste $20.000» sale `OUTGOING` e `IGNORED`, igual que en el correo.
7. **El mismo pago por dos canales:** el SMS y la notificación del mismo abono (o el SMS y el correo) tienen textos distintos.
   - Antes de cruzar, busca otro aviso del negocio que cumpla todo esto:
     - con `isIncome`;
     - de **otro canal**;
     - del mismo `bankKey` y el mismo monto;
     - con `receivedAt` a 10 minutos o menos.
   - Si lo hay, guarda este aviso con `status = IGNORED` y el mismo `paymentId` del otro, y **no** corras el cruce: si no, el mismo pago entra dos veces.
8. Si el aviso quedó como ingreso: `device.lastEventAt = ahora`. Responde `{ ok: true, noticeId }`.

**Logs:** nunca el texto ni el token. Solo `deviceId`, canal, banco y motivo de descarte.

**Probar sin la app:**
```
curl -X POST $API/api/v1/ingest/phone -H "Authorization: Bearer dv_…" -H "Content-Type: application/json" \
  -d '{"source":"push","sender":"Nequi","app":"<paquete de la app>","text":"Nequi: Recibiste $2.000. JUAN PEREZ te envió $2.000"}'
```

### 10.3 Extra: atajo de iPhone

El mismo endpoint sirve para un atajo de iPhone que reenvía los SMS del banco. Se vincula igual (el atajo guarda un token de `Device` con `name = "iPhone"`) y manda `source: "sms"`. Solo si sobra tiempo.

## 11. Cronograma

| Hora | Hito |
| --- | --- |
| 8:00–8:30 | Esqueleto, esquema, migración, contratos, `money` y `time` (§3) |
| 8:30–9:30 | Better Auth con código por correo, conectar Gmail, `/me`, `/onboarding`. Login funcionando desde el panel |
| 9:30–11:00 | `gmailSync`, catálogo de bancos, IA de avisos, guardas, `BankNotice` en la base |
| 11:00 | **Hito:** transfieres $1.000 a tu Bancolombia y en un minuto el aviso está en la base con el monto correcto |
| 11:00–11:45 | Vinculación (§10.1) y `POST /ingest/phone` (§10.2) sobre el mismo `ingestNotice`. Desde aquí Nicolás deja el servidor de mentira y vincula contra el tuyo, por el túnel |
| 11:45–12:45 | Motor de cruce (§8.2 y §8.3), cola por negocio, `POST /dev/notice` |
| 12:45–13:30 | Barrido, eventos, endpoints del panel. **Primer despliegue en Railway** (la app necesita una URL pública estable para el APK) |
| 13:30 | **Demo completa** |
| 13:30–15:00 | Pulir el panel (`GUIA-PANEL.md` §8), atajo de iPhone (extra) |
| 15:00 | Congelado |

## 12. Pruebas que tienen que pasar

**Montos con `parseCop`:**
- `"$2,00"` → 2
- `"$6.600,00"` → 6600
- `"1.500.000"` → 1500000
- `"25,00"` → 25

**Avisos:**
1. Correo de Bancolombia «Recibiste una transferencia por $45.000» → `INCOME_RECEIVED`, 45000, `UNMATCHED`.
2. Extracto de Davivienda con «Pago mínimo $192.082» → `IGNORED`, nunca ingreso.
3. «Enviaste $20.000 a…» de Nequi → `IGNORED` (`OUTGOING`).
4. Correo de un dominio que no está en la tabla `Bank` → ni se guarda.
5. El mismo `providerId` dos veces → un solo aviso.
6. Aviso con «a las 3:42» que llega a las 15:43 → `occurredAt` 15:42, no 03:42.

**Cruce:**
7. Comprobante de $45.000 a las 3:40 p. m. + aviso de $45.000 a las 3:41 p. m. → `VERIFIED`.
8. Mismo monto, referencias distintas → no cruzan.
9. Aviso de $45.000 sin comprobante → pago `PENDING`/`BANK`; llega el comprobante → el **mismo** pago queda `VERIFIED` (no dos pagos).
10. Comprobante sin aviso y `NOT_FOUND_AFTER_MINUTES=1` → al minuto, `NOT_FOUND` + intento `ENGINE` + evento.
11. Aviso tardío para ese pago → `VERIFIED` y el intento queda `RESOLVED`.

**Celular:**
12. Código de vinculación usado dos veces → la segunda da `400 INVALID_CODE`. Código de hace 11 minutos → lo mismo.
13. `POST /ingest/phone` con un token desvinculado → `401`.
14. Notificación de Nequi «Recibiste $2.000…» → aviso `PUSH`, `NEQUI`, 2000, `receivedAt` = el que mandó el celular.
15. La misma notificación dos veces en un minuto → la segunda `ignored: "REPEATED"`.
16. Notificación de Nequi «Aprovecha tu crédito preaprobado» → `ignored: "NOT_A_MOVEMENT"`.
17. SMS y notificación del mismo pago de $2.000 con 20 s de diferencia → un solo pago; el segundo aviso queda `IGNORED` con el mismo `paymentId`.

## 13. Errores típicos

- **Gmail se conecta pero falla al rato:** faltó `accessType: "offline"` o `prompt: "consent"`. Revoca el acceso en la cuenta de Google y vuelve a conectar Gmail desde Ajustes.
- **`redirect_uri_mismatch`:** el callback registrado en Google no es el del panel con `/api/auth/callback/google`.
- **El login no responde:** `express.json()` quedó antes del handler de Better Auth.
- **El día de hoy sale vacío por la noche:** agrupaste en UTC. Después de las 7 p. m. en Bogotá ya es mañana en UTC.
- **Prisma se queda sin conexiones en Supabase:** usa el pooler (6543) con `pgbouncer=true` para la app y `DIRECT_URL` para migrar.
- **Un pago entró dos veces:** el cruce corrió fuera de `withBusinessLock`.
