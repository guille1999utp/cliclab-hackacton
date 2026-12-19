# SíEntró · plan del proyecto

> Léelo entero antes de tocar código. Si eres una IA que ayuda a programar: este archivo es el contexto común del equipo. Después lee la guía de tu frente (`GUIA-API.md`, `GUIA-WHATSAPP.md`, `GUIA-PANEL.md` o `GUIA-APP.md`) y trabaja solo en las carpetas que esa guía te asigna.

## 1. Qué es

**SíEntró le dice a un comerciante, en segundos, si la plata de un comprobante de transferencia sí entró a su cuenta.**

El cajero le toma foto al pantallazo que le muestra el cliente y la manda a un WhatsApp. La IA lee el comprobante, el sistema lo cruza con el aviso que el banco le manda al negocio cuando recibe plata (un correo, o la notificación o el SMS que le llega al celular del negocio), y el bot responde:

- **Verificado:** el banco ya avisó ese pago. Puede entregar.
- **Pendiente:** todavía no llega el aviso del banco. El bot vuelve a escribir apenas llegue.
- **Sospechoso:** el comprobante ya se había usado, no es para este negocio o el banco nunca lo reportó.

El dueño ve todo en un panel web: lo recibido hoy, cada pago con su veredicto y los intentos sospechosos. Una app Android, instalada en el celular donde le llegan los avisos del banco, los manda al sistema en segundos.

**Categoría:** Economía. **Para quién:** vendedores de la plaza de mercado y tiendas de barrio de Cartago que cobran por Nequi, Bancolombia, Daviplata y Bre-B, y atienden solos o con un ayudante que no tiene acceso a la cuenta.

**El nombre es provisional.** Vive en una sola constante (`APP_NAME`) en `api/src/config.ts` y en `web/lib/config.ts`.

## 2. Qué entra y qué no

**MVP (tiene que funcionar a la 1:30 p. m.):**

1. Registro e inicio de sesión **solo con correo y un código de 6 dígitos** (OTP). Sin contraseña, sin Google ni Apple. El mismo flujo sirve para entrar y para registrarse.
   - **Conectar Gmail es un paso aparte** (en el onboarding o en Ajustes): ahí sí se abre Google, y solo para pedir `gmail.readonly`. Se puede saltar: con el celular Android ya entran avisos.
2. Onboarding de una pantalla: nombre del negocio, nombre del dueño, WhatsApp del dueño y, opcional, las cuentas donde recibe (banco + últimos 4 dígitos).
3. Lectura de Gmail cada 30 s: se traen los correos de los bancos del catálogo, la IA saca monto, pagador, hora y referencia, y se guardan como **avisos**.
4. Bot de WhatsApp: recibe la foto, la IA la lee, se revisa si es duplicado, se cruza con los avisos y se responde.
5. El pendiente se resuelve solo: cuando llega el aviso, el bot escribe «ya entró».
6. Barrido cada minuto: un pendiente que pasa el tiempo de espera sin aviso queda **No encontrado** y se registra como intento sospechoso.
7. Panel: tablero del día, lista de pagos con detalle y foto, intentos sospechosos, avisos del banco, números de WhatsApp autorizados y celulares conectados.
8. App Android (APK): se vincula al negocio con un código de 6 dígitos del panel, lee las notificaciones de las apps de los bancos (Nequi, Daviplata, Bancolombia…) y sus SMS, filtra en el teléfono y manda los avisos al API (`POST /api/v1/ingest/phone`). Así entran los pagos que no avisan por correo.

**Extras, en este orden, solo con el MVP andando:**

1. Asistente por WhatsApp para el dueño: «¿cuánto entró hoy?», «¿llegó lo de Carlos?».
2. El mismo asistente en el panel.
3. Avisos por SMS desde un atajo de iPhone, con el mismo `POST /api/v1/ingest/phone`.
4. Resumen del día por WhatsApp a las 6:00 p. m.

**Fuera:** Outlook, app de iPhone, publicar en Play Store, notificaciones push hacia el dueño (ese aviso ya lo da WhatsApp), conciliación con extractos, egresos, cuentas por cobrar, integraciones, planes y cobros, sucursales, permisos finos.

## 3. Equipo y frentes

| Persona | Frente | Carpetas que le pertenecen | Guía |
| --- | --- | --- | --- |
| Kevin | API (base, auth, Gmail, avisos, motor de cruce, vinculación del celular, endpoints, despliegue) y panel web | `api/` salvo las tres carpetas de Guillermo, y `web/` | `GUIA-API.md` y `GUIA-PANEL.md` |
| Guillermo | Bot de WhatsApp, lectura del comprobante, duplicados, respuestas, asistente del dueño | `api/src/whatsapp/`, `api/src/receipts/`, `api/src/assistant/` | `GUIA-WHATSAPP.md` |
| Nicolás | App Android: lectura de notificaciones y SMS de los bancos, vinculación con código, APK | `mobile/` | `GUIA-APP.md` |

Kevin lleva dos frentes: el API va primero (el bot y la app dependen de él) y el panel se recorta si hace falta. Lo que se puede quitar del panel sin romper la demo está marcado en `GUIA-PANEL.md` §8.

Archivos compartidos que **solo cambia Kevin** (los demás le piden el cambio por el grupo): `api/prisma/schema.prisma`, `api/src/app.ts`, `api/src/config.ts`, `api/package.json`. El contrato de la API (sección 7) lo cambia quien lo implementa, avisando en el grupo antes.

## 4. Arquitectura

```
Cliente paga ─► Banco ─► correo al Gmail del negocio ─► job gmailSync (30 s) ─► IA lee el aviso ─┐
              └─► notificación o SMS al celular ─► app Android ─► POST /ingest/phone ─► IA lee el aviso ─┤
                                                                                                  ▼
Cajero ─► foto por WhatsApp ─► Kapso ─► POST /webhooks/kapso ─► IA lee el comprobante ─► motor de cruce ─► Postgres
                ▲                                                                                 │
                └──────────────── respuesta del bot (Verificado / Pendiente / Sospechoso) ◄───────┘
Dueño ─► panel Next.js ─► /api/v1/* (mismo API, con cookie de sesión)
```

- **Un solo proceso de API** (Express + TypeScript) hace todo: auth, webhooks, jobs, IA, endpoints.
- **Jobs** con `setInterval` dentro del API. Sin Redis ni colas. Cada job tiene un candado en memoria para que dos vueltas no se pisen.
- **Postgres en Supabase**, con Prisma.
- **Imágenes de comprobantes** en Supabase Storage, bucket privado `receipts`. El panel las pide al API, nunca a Supabase directo.
- **IA** con AI SDK (`ai` + `@ai-sdk/google`), salida estructurada con zod.
- **Panel** Next.js. Llama al API a través de un *rewrite* de Next (`/api/*` → API), así la cookie de sesión es del mismo origen y no hay problemas de CORS ni de cookies de terceros.

## 5. Stack y versiones

| Pieza | Elección |
| --- | --- |
| Node | 22 LTS |
| Gestor | npm (un `package.json` en `api/` y otro en `web/`; nada de workspaces) |
| API | Express 5, TypeScript, `tsx watch` en desarrollo |
| ORM | Prisma 6 + Postgres (Supabase) |
| Auth | Better Auth (servidor en el API, cliente en el panel), plugin `emailOTP`. Google solo se **vincula** para leer Gmail, no sirve para entrar |
| Correo saliente | Resend (manda el código de 6 dígitos). Sin llave y en desarrollo, el código sale en la consola del API |
| IA | AI SDK con `@ai-sdk/google` (Gemini); modelo por defecto `gemini-3.5-flash-lite`, cambiable con `AI_MODEL` |
| Validación | zod |
| Gmail | `googleapis` |
| WhatsApp | Kapso (API REST + webhook) |
| Panel | Next.js 16 App Router, Tailwind 4, componentes propios sobre Base UI, TanStack Query, Hugeicons, Motion |
| App Android | Expo (development build) + módulo nativo en Kotlin; APK instalado a mano |
| Despliegue | Railway (API) + Vercel o Railway (panel). Plan B: `cloudflared tunnel` |

## 6. Modelo de datos

Prisma, nombres en inglés en el código, textos en español en la UI. Montos en **pesos colombianos** con `Decimal(14,2)`. Fechas en UTC en la base; se muestran en hora de Bogotá (UTC-5 fijo, sin horario de verano).

Tablas de Better Auth (las genera su CLI): `user`, `session`, `account`, `verification`. La fila de `account` con `providerId = "google"` guarda `accessToken`, `refreshToken` y `accessTokenExpiresAt` de Gmail.

**Business** (negocio; un usuario tiene uno)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id | cuid | |
| ownerId | → user | único |
| name | string | |
| holderName | string? | nombre del titular de las cuentas que reciben |
| gmailEmail | string? | el Gmail que se lee. Vacío hasta que el dueño lo conecta; puede ser distinto del correo con el que entra |
| gmailLastSyncAt | DateTime? | |
| gmailCursorAt | DateTime? | hasta dónde se leyó |
| createdAt | DateTime | |

**ReceivingAccount** (cuentas donde el negocio recibe; opcional en el MVP)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id, businessId | | |
| bankKey | string | clave de la tabla `Bank` (`NEQUI`, `BANCOLOMBIA`…) |
| last4 | string? | últimos 4 dígitos; las billeteras usan el celular |
| label | string? | «Nequi de la tienda» |

**Member** (quién puede mandar comprobantes al bot)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id, businessId | | |
| name | string | |
| phone | string | E.164 sin `+` (`573001234567`); **único en toda la tabla** |
| role | enum `OWNER`, `CASHIER` | el dueño también puede preguntarle al bot |
| active | bool | |

**BankNotice** (aviso del banco)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id, businessId | | |
| channel | enum `EMAIL`, `SMS`, `PUSH`, `SIMULATED` | `PUSH` = notificación de la app del banco, vía la app Android |
| deviceId | → Device? | el celular que lo mandó (solo `SMS` y `PUSH`) |
| providerId | string | id del mensaje de Gmail; en `SMS`/`PUSH`, `sha256(texto normalizado)` + franja de 3 min. `@@unique([businessId, providerId])` |
| bankKey | string? | sale del remitente (o del paquete de la app del banco), no de la IA |
| isIncome | bool | false = no es plata que entró (extracto, envío propio, código, publicidad) |
| kind | enum `INCOME_RECEIVED`, `STATEMENT_OR_BILL`, `OUTGOING`, `SECURITY_OR_CODE`, `MARKETING`, `OTHER` | |
| amount | Decimal? | |
| occurredAt | DateTime? | hora del pago según el banco |
| occurredAtStated | bool | true si el texto traía la hora |
| receivedAt | DateTime | hora en que llegó el correo (`internalDate` de Gmail) o en que llegó al celular (`receivedAt` que manda la app) |
| payerName, reference, accountLast4 | string? | |
| excerpt | string | primeros 160 caracteres, para depurar |
| extractedBy | string | `ai:<modelo>` o `regex` |
| status | enum `UNMATCHED`, `MATCHED`, `IGNORED` | |
| paymentId | → Payment? | a qué pago quedó pegado |

**Device** (celular Android vinculado al negocio)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id, businessId | | |
| name | string | modelo del celular («Galaxy A15») |
| tokenHash | string | `sha256` del token; el token en claro solo se devuelve una vez, al vincular. Único |
| lastEventAt | DateTime? | último aviso de banco que mandó |
| lastTestAt | DateTime? | última «Probar conexión» |
| revokedAt | DateTime? | desvinculado: su token ya no sirve |
| createdAt | DateTime | |

**PairingCode** (código de 6 dígitos para vincular un celular)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id, businessId | | uno activo por negocio: pedir otro anula el anterior |
| code | string | 6 dígitos al azar |
| expiresAt | DateTime | 10 minutos |
| usedAt | DateTime? | |

**Payment** (pago / ingreso: una fila por plata que entró o que alguien dice que entró)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id, businessId | | |
| status | enum `VERIFIED`, `PENDING`, `NOT_FOUND` | |
| origin | enum `WHATSAPP`, `BANK`, `MANUAL` | `BANK` = lo creó un aviso sin comprobante todavía |
| amount | Decimal | |
| occurredAt | DateTime | |
| payerName, reference, bankLabel, accountLabel | string? | |
| destinationLast4 | string? | |
| receiptSha256 | string? | `@@unique([businessId, receiptSha256])` |
| receiptPath | string? | ruta en el bucket `receipts` |
| minutePrecise | bool | la hora del comprobante trae minutos reales |
| reportedByPhone, reportedByName | string? | quién mandó la foto |
| waMessageId | string? | id del mensaje de WhatsApp, para responder en hilo |
| pendingNotifiedAt | DateTime? | cuándo el bot le dijo «Esperando al banco» al cajero. Solo si está lleno se le manda después el «ya entró» o el «no confirmado» |
| verifiedAt | DateTime? | |
| createdAt | DateTime | |

**SuspiciousAttempt** (intento sospechoso: no crea pago)
| Campo | Tipo | Nota |
| --- | --- | --- |
| id, businessId | | |
| kind | enum `DUPLICATE`, `NOT_FOUND`, `TAMPERED`, `WRONG_DESTINATION` | |
| status | enum `OPEN`, `RESOLVED`, `DISMISSED` | |
| channel | enum `WHATSAPP`, `ENGINE` | `ENGINE` = lo marcó el barrido |
| duplicateMatch | enum `EXACT_FILE`, `SAME_REFERENCE`, `SAME_PAYMENT`? | solo en duplicados |
| amount, payerName, reference, bankLabel | | lo que decía el comprobante |
| occurredAt | DateTime? | |
| attemptedAt | DateTime | |
| reportedByPhone, reportedByName | string? | |
| originalPaymentId | → Payment? | el pago que ya había usado ese comprobante |
| paymentId | → Payment? | en `NOT_FOUND`, el pago que se quedó sin aviso |
| receiptPath | string? | |
| reason | string | frase corta para el panel y el bot |
| resolvedAt, resolutionNote | | |

## 7. Contrato de la API

Base: `/api/v1`. JSON. Fechas en ISO UTC. Montos como número (`45000` = $45.000; `146357.19` = $146.357,19). Errores: `{ "error": { "code": "TEXTO_EN_MAYUS", "message": "Mensaje en español para mostrar" } }`. Todas las rutas del panel exigen sesión; el negocio sale de la sesión, nunca de la URL.

| Método y ruta | Respuesta | Dueño |
| --- | --- | --- |
| `GET /me` | `{ user:{id,name,email,image}, business: Business \| null, gmail:{connected,email,lastSyncAt} }` | Kevin |
| `POST /onboarding` `{ ownerName, businessName, whatsapp, holderName?, accounts?: [{bankKey,last4?}] }` | `{ business }`. Crea el `Member` OWNER con ese WhatsApp | Kevin |
| `PATCH /business` `{ name?, holderName? }` | `{ business }` | Kevin |
| `GET /banks` | `[{ key, nombre, color }]` | Kevin |
| `GET /accounts` · `POST /accounts` · `DELETE /accounts/:id` | cuentas que reciben | Kevin |
| `GET /members` · `POST /members {name, phone, role}` · `PATCH /members/:id {name?, active?}` | números autorizados. `409 PHONE_TAKEN` si el número es de otro negocio | Kevin |
| `GET /dashboard?date=YYYY-MM-DD` | ver abajo | Kevin |
| `GET /payments?status=&q=&from=&to=&page=&pageSize=` | `{ data: Payment[], page, pageSize, total, totals:{ amount, count, byStatus:{VERIFIED:{count,amount},…} } }` | Kevin |
| `GET /payments/:id` | `Payment` + `notices: BankNotice[]` + `suspicious: SuspiciousAttempt[]` + `receiptUrl` | Kevin |
| `GET /payments/:id/receipt` | la imagen (bytes, `Content-Type` de la imagen) | Guillermo |
| `POST /payments/:id/approve` | marca VERIFIED a mano (`origin` no cambia) | Kevin |
| `GET /suspicious?status=&kind=&page=` | `{ data, total, totals:{ count, amount, byKind } }` | Kevin |
| `POST /suspicious/:id/resolve {status:"RESOLVED"\|"DISMISSED", note?}` | el intento | Kevin |
| `POST /receipts` | revisa un comprobante subido desde el panel | Kevin |
| `GET /live` | conexión abierta (SSE): la plata apenas entra | Kevin |
| `GET /notices/incoming?after=` | la plata que acaba de entrar, para anunciarla en voz alta | Kevin |
| `GET /notices?page=` | avisos del banco, nuevos primero | Kevin |
| `POST /gmail/sync` | fuerza una vuelta del job para este negocio | Kevin |
| `POST /dev/notice {amount, payerName?, bankKey?}` | crea un aviso `SIMULATED` y corre el cruce. Solo con `ENABLE_DEV_TOOLS=true` | Kevin |
| `GET /devices` · `DELETE /devices/:id` | celulares vinculados del negocio, y desvincular uno | Kevin |
| `POST /devices/pairing-code` | `{ code, expiresAt }`: código de 6 dígitos, vence en 10 min | Kevin |
| `POST /devices/pair {code, name}` (sin sesión, máx. 5 intentos por minuto por IP) | `{ deviceToken, business:{name}, webUrl, capture:{ smsSenders, smsKeywords, packages, bankNames } }`. `400 INVALID_CODE` | Kevin (la usa Nicolás) |
| `GET /devices/me` · `DELETE /devices/me` (con `Authorization: Bearer <deviceToken>`) | estado del celular `{ business, lastEventAt, lastNotice, capture }`, y desvincularse | Kevin (la usa Nicolás) |
| `POST /ingest/phone {source, sender, app?, text, receivedAt?}` (con Bearer) | `{ ok, noticeId? \| ignored? \| test? }`; `401` si el token no sirve. Detalle en `GUIA-API.md` §10 | Kevin (la usa Nicolás) |
| `POST /webhooks/kapso` | webhook del bot (sin sesión; firma de Kapso) | Guillermo |
| `POST /assistant {message}` (extra) | `{ reply }`: el mismo asistente del dueño que contesta por WhatsApp | Guillermo |

`GET /dashboard` responde:
```json
{
  "date": "2026-12-19",
  "totals": { "received": 1250000, "count": 31 },
  "kpis": { "verified": 27, "pending": 2, "unconfirmed": 1, "suspicious": 1 },
  "byHour": [{ "hour": 8, "verified": 120000, "pending": 0 }],
  "recent": [ /* 10 Payment, nuevos primero */ ],
  "gmail": { "connected": true, "lastSyncAt": "…", "lastNoticeAt": "…" },
  "phones": { "count": 1, "lastEventAt": "…" }
}
```
`unconfirmed` = pagos `PENDING` con `origin = BANK` (el banco avisó y nadie ha mandado el comprobante).

### 7.1 Contrato interno entre el bot y el motor

El bot (Guillermo) y el motor de cruce (Kevin) viven en el mismo proceso y se hablan con funciones, no con HTTP. Kevin publica estas firmas en el primer commit, aunque por dentro lancen `TODO`, para que Guillermo programe contra ellas desde las 8:30:

| Archivo | Exporta | Qué hace |
| --- | --- | --- |
| `api/src/db.ts` | `prisma` | cliente único de Prisma |
| `api/src/lib/money.ts` | `parseCop(text): number \| null`, `formatCop(n): string` | `"$6.600,00"` → `6600`; `45000` → `"$45.000"` |
| `api/src/lib/time.ts` | `bogotaDayRange(date)`, `formatBogota(date)`, `toBogotaIso(fecha, hora)` | todo lo de la zona horaria en un solo sitio |
| `api/src/ai/client.ts` | `extractObject({ schema, system, text?, imageBytes?, mimeType? })` | envoltorio de `generateText` con salida estructurada y el modelo de `AI_MODEL`, 30 s de tope y 1 reintento |
| `api/src/matching/lock.ts` | `withBusinessLock(businessId, fn)` | cola en memoria: todo lo que crea o cruza pagos de un negocio pasa en fila |
| `api/src/matching/index.ts` | `findBankPaymentForReceipt(businessId, datos)` | un pago `PENDING`/`BANK` del mismo dinero (el aviso llegó antes que la foto) |
| | `verifyWithBankPayment(bankPaymentId, receipt)` | le pega el comprobante a ese pago y lo deja `VERIFIED` |
| | `matchPayment(paymentId)` | busca un aviso `UNMATCHED` que cuadre; si lo hay, verifica y devuelve el pago actualizado |
| `api/src/events.ts` | `events` (EventEmitter) | `payment.verified` `{ payment, via: "notice" \| "manual" }` y `payment.not_found` `{ payment, attempt }` |

Regla de los eventos: **solo los emite el camino que no viene del bot** (el job de Gmail, el barrido, la aprobación manual del panel). Cuando el bot crea un pago y el cruce ocurre en esa misma llamada, el bot ya responde «Verificado» directo y no hay evento.

## 8. Estados y textos

El mismo vocabulario en el bot y en el panel:

| Caso | Etiqueta | Color | Frase |
| --- | --- | --- | --- |
| `VERIFIED` | Verificado | verde | El banco confirmó que la plata entró. |
| `PENDING` + `WHATSAPP` | Esperando al banco | ámbar | Todavía no llega el aviso del banco. |
| `PENDING` + `BANK` | Sin comprobante | ámbar | El banco avisó este pago; nadie ha mandado el comprobante. |
| `NOT_FOUND` | No encontrado | gris | El banco no reporta este pago. |
| Intento `DUPLICATE` | Duplicado | rojo | Este comprobante ya se había usado. |
| Intento `WRONG_DESTINATION` | Otra cuenta | rojo | El comprobante es de una transferencia a otra cuenta. |
| Intento `TAMPERED` | Posible edición | rojo | La imagen tiene señales de haber sido editada. |

## 9. Variables de entorno

`api/.env` (nunca al repo; hay un `api/.env.example` con las claves vacías):
```
PORT=4000
DATABASE_URL=            # Supabase, pooler 6543, con ?pgbouncer=true
DIRECT_URL=              # Supabase, 5432, para migraciones
BETTER_AUTH_SECRET=      # openssl rand -base64 32
BETTER_AUTH_URL=http://localhost:3000   # el origen PÚBLICO del panel (por el rewrite)
WEB_URL=http://localhost:3000
RESEND_API_KEY=          # manda el código de acceso; vacío en local = sale en la consola
EMAIL_FROM=SíEntró <acceso@tu-dominio>
GOOGLE_CLIENT_ID=        # solo para conectar Gmail
GOOGLE_CLIENT_SECRET=
GOOGLE_GENERATIVE_AI_API_KEY=
AI_MODEL=gemini-3.5-flash-lite
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
KAPSO_API_KEY=
KAPSO_PHONE_NUMBER_ID=
KAPSO_WEBHOOK_SECRET=
GMAIL_SYNC_SECONDS=1
NOT_FOUND_AFTER_MINUTES=10   # en la demo, 3
ENABLE_DEV_TOOLS=true
TZ=UTC
```
`mobile/.env` (se lee al compilar el APK):
```
EXPO_PUBLIC_API_URL=https://…   # la URL PÚBLICA del API (Railway o el túnel), nunca localhost
EXPO_PUBLIC_APP_NAME=SíEntró
```
`web/.env.local`:
```
API_URL=http://localhost:4000
NEXT_PUBLIC_APP_NAME=SíEntró
NEXT_PUBLIC_DEV_TOOLS=true       # muestra /laboratorio
NEXT_PUBLIC_BOT_PHONE=12012283067   # WhatsApp del bot, con indicativo y sin +
```

## 10. Reglas de trabajo

- **Commits pequeños y seguidos**: cada 30–45 minutos por persona, en español, en imperativo: `Leer avisos de Gmail cada 30 s`.
- `git pull --rebase` antes de cada `push`. Todos trabajan en `main`; cada uno en sus carpetas.
- **Nunca** subir `.env`, llaves ni datos reales de clientes. El repo pasa a público a las 4:00 p. m.
- Antes de las 4:00 p. m.: `git log -p | grep -iE "key|secret|token"` para revisar que no se haya colado una llave. Si se coló, se rota la llave: borrar el commit no basta.
- A las 4:00 p. m.: se agrega `LICENSE` (MIT) y el repo pasa a público.
- Datos de prueba en `api/fixtures/` (comprobantes y correos `.eml`), siempre anonimizados.

## 11. Cronograma

| Hora | Hito |
| --- | --- |
| 8:00–8:30 | Kevin: esqueleto del API, Prisma, `.env.example` (después `create-next-app`). Guillermo: webhook de Kapso respondiendo «recibido» por túnel. Nicolás: `create-expo-app` y un build de desarrollo abriendo en un celular real |
| 11:00 | Cada frente muestra lo suyo: login + avisos de Gmail en la base · foto leída y guardada · SMS y notificación de banco saliendo del celular con la app cerrada · panel con login |
| 1:30 | **Demo completa con una transferencia real.** Si no funciona, se para todo lo demás |
| 3:00 | Congelado de funciones. README, guion y video de respaldo |
| 4:00 | MIT + repo público. Semifinal: 3 min de demo + 2 de preguntas |

## 12. La demo (3 minutos)

1. El problema en 20 s: la vendedora de la plaza que recibe 30 transferencias un sábado.
2. Un jurado le pasa $2.000 por Nequi a la vendedora y le manda el pantallazo al bot. La notificación de Nequi entra al celular con la app, el aviso llega en segundos y el bot responde Verificado (o Pendiente → «ya entró» apenas llega). El panel cambia solo. Si el jurado prefiere Bancolombia, el aviso entra por el correo.
3. El comprobante del paso 2 otra vez → «Este pago ya estaba registrado», con la hora del original. Aparece en Sospechosos.
4. Un comprobante con el monto editado → «Esperando al banco»; a los 3 minutos (`NOT_FOUND_AFTER_MINUTES=3`) el bot escribe solo: «Pago no confirmado, mejor no entregues».
5. Qué hace la IA que sin ella no se podría: leer cualquier comprobante y cualquier aviso de banco (correo, SMS o notificación) sin una plantilla por banco.
