# Guía del bot de WhatsApp · Guillermo

> Para Guillermo y su IA. Antes lee `PLAN.md` entero: ahí están el modelo de datos, los estados y el contrato con el motor de cruce. Esta guía dice qué construir en `api/src/whatsapp/` y `api/src/receipts/`, paso a paso, con cada mensaje que manda el bot.

## 1. Tu frente en una frase

El cajero le manda al bot la foto de un comprobante. El bot la lee con IA, revisa que no esté repetida, la registra, la cruza con los avisos del banco y contesta en segundos con una tarjeta: **Verificado**, **Esperando al banco** o **Ya estaba registrado**. Si quedó esperando, el bot vuelve a escribir solo cuando el banco confirme o cuando se venza la espera.

## 2. Qué es tuyo y qué no

**Tuyo:**
- `api/src/whatsapp/`: webhook de Kapso, identificar quién escribe, decidir la ruta, enviar mensajes y tarjetas, escuchar los eventos para el «ya entró».
- `api/src/receipts/`: descargar la imagen, guardarla en Supabase Storage, leerla con IA, detectar duplicados, registrar el pago.
- `GET /api/v1/payments/:id/receipt`: servir la imagen al panel.
- Extra: el asistente del dueño (`api/src/assistant/` y `POST /api/v1/assistant`).

**No es tuyo (lo usas, no lo cambias):**
- El esquema de Prisma, `db.ts`, `lib/money.ts`, `lib/time.ts`, `ai/client.ts` y `matching/*` son de Kevin. Si necesitas un campo o una función nueva, se la pides por el grupo.
- Las pantallas también son de Kevin. Tu único compromiso con ellas: el botón **Ver detalle** abre `${WEB_URL}/pagos?detalle=<paymentId>`.

## 3. Cuentas y llaves que necesitas

1. **Kapso** (kapso.ai): crea el proyecto y usa el **número sandbox**. Cada teléfono que vaya a probar tiene que unirse al sandbox mandando el código que da Kapso; hazlo con los tres celulares del equipo y con uno extra para el jurado.
2. En Kapso, copia `KAPSO_API_KEY` y el `KAPSO_PHONE_NUMBER_ID` del número sandbox.
3. Crea el webhook de Kapso apuntando a `https://<túnel o dominio>/webhooks/kapso`, evento **mensaje recibido**. Guarda el secreto de firma en `KAPSO_WEBHOOK_SECRET`.
4. En local, el webhook entra por `cloudflared tunnel --url http://localhost:4000`. La URL del túnel cambia cada vez que lo reinicias: actualízala en Kapso.
5. Supabase Storage: bucket **privado** `receipts`. Usa `SUPABASE_SERVICE_ROLE_KEY` solo en el API.

Antes de programar, revisa en la documentación de Kapso: la cabecera de la firma del webhook, la forma exacta del payload de «mensaje recibido» y el endpoint para enviar mensajes (Kapso hace de proxy de la API de WhatsApp Cloud, así que los cuerpos de los mensajes son los de Meta).

## 4. El recorrido de un mensaje

```
POST /webhooks/kapso
  1. verificar firma → 401 si no cuadra
  2. responder 200 de una (WhatsApp reintenta si tardas) y seguir en segundo plano
  3. normalizar el mensaje
  4. descartar lo que no es un mensaje entrante (anti-bucle)
  5. deduplicar por id del mensaje (Kapso puede entregar dos veces)
  6. marcar leído + «escribiendo…»
  7. identificar al remitente (Member por teléfono)
  8. decidir la ruta → saludo / pedir foto / fuera de tema / formato no válido / procesar comprobante / asistente del dueño
  9. responder en hilo (citando el mensaje del cajero)
```

### 4.1 Normalizar

De cada webhook saca un objeto plano. Campos que necesitas:

| Campo | De dónde | Nota |
| --- | --- | --- |
| `from` | `message.from` | solo dígitos, sin `+` (`573001234567`). Para buscar el `Member`, pásalo por `normalizePhone` (`lib/phone.ts`): los números de México, Argentina y Brasil llegan distintos a como se marcan |
| `type` | `message.type` | `image`, `document`, `text`, `audio`, `sticker`, `contacts`, otro |
| `waMessageId` | `message.id` | para responder en hilo y para no procesar dos veces |
| `mediaUrl`, `mimeType` | la URL de media que trae Kapso | prefiere la de Kapso: la de Meta vence rápido |
| `caption` | pie de foto | aquí viene el nombre del cliente si el cajero lo escribe |
| `text` | `message.text.body` | |
| `profileName` | nombre del perfil de WhatsApp | **no** lo uses para saludar: muchos tienen apodos o el nombre de otro negocio |

**Guarda anti-bucle (crítica):** procesa solo eventos de *mensaje recibido* con dirección *entrante*. Si dejas pasar los mensajes que el propio bot envía, el bot se responde a sí mismo sin parar.

**Idempotencia:** guarda los `waMessageId` procesados (un `Set` en memoria con los últimos 500 basta) y descarta repetidos.

### 4.2 Identificar quién escribe

Busca `Member` con `phone = from` y `active = true`.

| Caso | Qué pasa |
| --- | --- |
| No existe | Mensaje **Número no registrado** (sección 6.1). Solo una vez por número cada 24 h; después, silencio. Evita conversaciones infinitas con otros bots |
| Existe, rol `CASHIER` | Puede mandar comprobantes |
| Existe, rol `OWNER` | Puede mandar comprobantes **y** preguntarle al asistente (extra) |

En el MVP un número pertenece a un solo negocio (`phone` es único), así que no existe el caso «¿en cuál de tus negocios lo registro?».

### 4.3 Decidir la ruta

En este orden (el orden importa):

1. **Imagen** con `mimeType` JPG, PNG, WebP o HEIC → **procesar comprobante** (sección 5).
2. **GIF** (`image/gif` o video corto) → rechazo *Un GIF no me sirve*.
3. **Otra imagen rara** → rechazo *Ese formato no lo reconozco*.
4. **Documento**:
   - PDF → **extra**: procesarlo igual que una imagen (la IA lee PDF). En el MVP, rechazo *Eso llegó como archivo*.
   - Otro documento → rechazo *Eso llegó como archivo*.
5. **Audio** → mensaje *Por ahora no escucho audios*. Si el que escribe es `OWNER` y ya está el asistente, transcribir y pasarle la pregunta (extra).
6. **Texto**:
   - Es un saludo → **saludo**.
   - Pide verificar un pago («quiero verificar un pago», «¿le llegó la plata?», «revisa este nequi») → **pedir la foto**.
   - Es del dueño y el asistente está listo → **asistente**.
   - Cualquier otra cosa → **fuera de tema**.
7. Sticker, ubicación, contacto, reacción → **fuera de tema**, o silencio para las reacciones.

**Detectar un saludo:** pasa el texto a minúsculas, sin tildes ni signos, y colapsa letras repetidas («holaaa» → «hola»). Es saludo si tiene 40 caracteres o menos y contiene una de estas frases o palabras:
- Frases: buenos días, buen día, buenas tardes, buenas noches, qué hubo, qué más, qué tal, cómo va, cómo está, cómo amaneció.
- Palabras: hola, ola, holi, buenas, hey, quiubo, saludos, aló, parce, vecino, vecina, menú, inicio, ayuda.

**Detectar que pide verificar:** contiene alguna raíz de esta lista: verific, valid, confirm, revis, comprob, pago, pagu, pagar, transf, consign, abon, deposit, llegó, llega, recibí, nequi, daviplata, bancolombia, bre-b, plata.

## 5. Procesar un comprobante

```
1. descargar la imagen (tope 8 s y 10 MB)
2. sha256 de los bytes
3. ¿ya existe ese sha256 en el negocio? → DUPLICADO (EXACT_FILE), sin llamar a la IA
4. leer con IA (sección 5.1)
5. validar lo leído (sección 5.2) → si falla, mensaje de rechazo y fin
6. ¿misma referencia o mismo pago al minuto? → DUPLICADO (SAME_REFERENCE / SAME_PAYMENT)
7. ¿destino contradice las cuentas del negocio? → OTRA CUENTA
8. subir la imagen al bucket: receipts/{businessId}/{yyyy-mm}/{sha256}.{ext}
9. withBusinessLock(businessId):
     a. findBankPaymentForReceipt → si existe: verifyWithBankPayment → VERIFICADO
     b. si no: crear Payment PENDING / origin WHATSAPP
     c. matchPayment(id) → si quedó VERIFIED → VERIFICADO
10. si sigue PENDING: guardar pendingNotifiedAt = now y responder ESPERANDO AL BANCO
```

Pasos 3 y 6: el duplicado **no crea pago**. Crea un `SuspiciousAttempt` `DUPLICATE`, `channel = WHATSAPP`, con `originalPaymentId`. Si el mismo número manda la misma foto dos veces en 2 minutos, no crees dos intentos.

### 5.1 Leer el comprobante con IA

Usa `extractObject` de `ai/client.ts` con la imagen achicada (lado largo de 1568 px, JPEG calidad 80; `sharp` lo hace). Esquema zod de salida, con **todos los campos obligatorios y `nullable`** (los opcionales hacen fallar la salida estructurada):

| Campo | Tipo | Regla |
| --- | --- | --- |
| `whatISee` | string | 3–10 palabras que describen la imagen tal cual («un plato de comida», «la pantalla de Nequi con una transferencia») |
| `isReceipt` | boolean \| null | ¿es la pantalla o el comprobante de un banco o billetera? `null` solo si la imagen es indescifrable |
| `readable` | boolean | ¿se alcanza a leer el texto? |
| `problem` | `"borrosa" \| "lejana" \| "oscura" \| "reflejo" \| "cortada" \| "tapada"` \| null | solo si no es legible |
| `completed` | boolean \| null | `true` si confirma que el envío **ya se hizo** (visto verde, «transferencia exitosa», número de comprobante). `false` si es la pantalla **previa** («estás a punto de enviar», botones Confirmar/Cancelar) |
| `isTestMode` | boolean | dice prueba, demo o sandbox |
| `amountText` | string \| null | el valor **tal como aparece**, con sus puntos y comas: `"$6.600,00"` |
| `date` | string \| null | `YYYY-MM-DD`, solo si se lee |
| `time` | string \| null | `HH:MM` en 24 h, solo si se lee |
| `reference` | string \| null | número de comprobante, aprobación, CUS o referencia, carácter por carácter |
| `payerName` | string \| null | quien **envía** |
| `payeeName` | string \| null | quien **recibe** |
| `originBank` | string \| null | banco o billetera desde donde se envió |
| `destinationBank` | string \| null | banco destino, **solo si el comprobante lo nombra** |
| `destinationAccount` | string \| null | cuenta o celular destino como aparece (`*4821`, `300***1234`) |
| `confidence` | number | 0 a 1 |

Lo que el prompt le tiene que dejar claro al modelo (escríbelo con tus palabras):
1. Primero describe qué ves y decide si es un comprobante. La foto de un teclado no es «borrosa»: simplemente no es un comprobante.
2. Si no se lee, no adivines: todo lo demás en `null`.
3. En Colombia el punto separa miles y la coma, decimales: `"2,00"` son dos pesos, no dos mil.
4. Si hay monto, 4×1000 y total, el que sirve es el **monto transferido**.
5. Fecha y hora solo si se leen. Nunca la fecha de hoy. Un dato inventado es peor que uno vacío.
6. El banco destino solo si el comprobante lo dice. Una llave Bre-B tipo `@davi123` no dice qué banco es.

**El monto lo convierte el código, no la IA:** `parseCop(amountText)` de `lib/money.ts`. Así no vuelve a pasar que «25,00» se lea como 2500.

### 5.2 Validar lo leído, en este orden

| # | Condición | Mensaje (sección 6.3) |
| --- | --- | --- |
| 1 | `isReceipt === false` | *Eso no es un comprobante* (nombra lo que vio, con `whatISee`) |
| 2 | `readable === false` o `isReceipt === null` | *La foto salió…* según `problem` |
| 3 | `completed === false` | *Esa transferencia no se ha hecho* |
| 4 | `isTestMode` | *Ese comprobante es de prueba* |
| 5 | `parseCop(amountText)` vacío o ≤ 0 | *No veo el valor del pago* |

Datos derivados:
- `occurredAt` = `toBogotaIso(date, time)`. Si hay fecha sin hora, las 12:00 de ese día y `minutePrecise = false`. Si no hay fecha, la hora de llegada del mensaje y `minutePrecise = false`.
- `payerName` = el **pie de foto** si el cajero escribió un nombre (3–60 caracteres, sin números). Si no, el que leyó la IA.
- `destinationLast4`: los últimos 4 dígitos de `destinationAccount` si trae `*1234` o «terminada en 1234». Un `@alias`, una cédula o un NIT no cuentan.

### 5.3 Duplicados

| Evidencia | Regla | Certeza |
| --- | --- | --- |
| `EXACT_FILE` | mismo sha256 en el negocio | segura |
| `SAME_REFERENCE` | misma referencia normalizada (mayúsculas, solo A-Z0-9, 4 caracteres o más) en un pago o intento del negocio. Si las dos referencias existen y son **distintas**, son dos pagos distintos y ninguna otra regla los junta | segura |
| `SAME_PAYMENT` | mismo monto, `minutePrecise` en los dos, horas a 2 minutos o menos, y que nombre del pagador y banco no se contradigan | posible |

Un pago `PENDING`/`BANK` sin comprobante **nunca** es «el original»: ahí es donde se pega el comprobante (paso 9a).

### 5.4 Otra cuenta

Si el negocio declaró cuentas (`ReceivingAccount`) y el comprobante trae `destinationLast4` que no coincide con ninguna, o `destinationBank` nombra un banco que el negocio no tiene: intento `WRONG_DESTINATION`, no se registra pago, mensaje *Ese pago fue a otra cuenta*. Daviplata y Davivienda cuentan como la misma entidad; Nequi y Bancolombia no. Si el negocio no declaró cuentas, esta regla no aplica.

## 6. Todos los mensajes

### Formato

- **Tarjeta** (mensaje interactivo de WhatsApp tipo `cta_url`): encabezado de máximo 60 caracteres con **un solo emoji** de estado, cuerpo, pie de máximo 60 caracteres sin formato (WhatsApp lo pinta gris y pequeño: ahí va el consejo) y un botón con enlace de máximo 20 caracteres.
- **Texto** (respaldo, o cuando no hay enlace que dar): `*título*` en negrita, cuerpo y consejo en _cursiva_ al final.
- Siempre en hilo: `context.message_id` = el `waMessageId` del cajero.
- Montos como `$45.000`; fechas como `19 dic 2026, 3:42 p. m.` en hora de Bogotá (`formatCop`, `formatBogota`).
- Referencias de más de 20 caracteres se muestran recortadas: `…` más los últimos 10.
- Si la tarjeta falla al enviarse, manda el mismo contenido como texto.

### Bloque de datos (se repite en varias tarjetas)

```
💵 *Monto:* $45.000
*Cliente:* Carlos Pérez        ← si no hay: _no aparece en el comprobante_
*Banco:* Nequi                 ← si se sabe
*Fecha:* 19 dic 2026, 3:42 p. m.
*Referencia:* M12345678        ← si hay
```

### 6.1 Antes del comprobante

**Saludo** (texto, a un miembro activo):
```
👋 *¡Hola, {primer nombre del Member}!*

Soy el asistente de pagos de *{negocio}*.

Mándame la foto o la captura del comprobante y te digo al momento si la plata sí entró.

_Si son varios pagos, mándalos todos. Y si escribes el nombre del cliente en el pie de la foto, lo guardo con el pago._
```

**Pide verificar un pago, pero sin foto:**
```
🧾 *¡Claro, {nombre}! Te ayudo con ese pago*

Mándame la foto o la captura del comprobante y lo reviso de una.

_Solo imágenes. Si son varios, mándalos todos._
```

**Fuera de tema** (elige una al azar, para que no se sienta un robot):
- `🧾 *De eso no sé nada*` / `Lo mío son los comprobantes: me mandas la foto, la leo y te digo si la plata entró.`
- `🧾 *Soy de un solo oficio*` / `Comprobantes y nada más. Ni el clima, ni chistes, ni consejos de vida.`
- `🧾 *Ahí sí me corchaste*` / `Yo solo sé una cosa: mirar un comprobante y decirte si el banco lo confirma.`

Siempre con el cierre: `_Mándame la foto de un pago y me pongo a trabajar._`

**Número no registrado** (tarjeta, una vez cada 24 h por número):
- Encabezado: `🔒 Este número no está registrado`
- Cuerpo: `No encuentro este número en ningún negocio de {APP_NAME}, así que todavía no puedo revisar tus pagos. Si eres el dueño, registra tu negocio; si eres cajero, pídele al dueño que agregue tu número.`
- Pie: `Es gratis y toma un minuto`
- Botón: `Registrarme` → `${WEB_URL}`

**Audio:**
```
🎧 *Por ahora no escucho audios*

Mándame la foto del comprobante y lo reviso.
```

### 6.2 Formato no válido

Todas son tarjetas con botón `Ver ejemplo` → `${WEB_URL}/ayuda/comprobante` (Kevin hace esa página con una captura de ejemplo; si no está lista, manda solo texto).

| Caso | Encabezado | Cuerpo | Pie |
| --- | --- | --- | --- |
| Documento | `📄 Eso llegó como archivo` | `WhatsApp me lo entregó como documento y no como imagen, así que no lo puedo abrir.` | `Adjunta desde Galería o Fotos, no desde Documento` |
| GIF | `🎞️ Un GIF no me sirve` | `Se mueve, y no sé cuál cuadro leer.` | `Mándame una captura de pantalla fija` |
| Otro formato | `📸 Ese formato no lo reconozco` | `Solo leo imágenes JPG, PNG, WebP y HEIC.` | `Una captura de pantalla normal siempre funciona` |

### 6.3 La IA no pudo usar la imagen

Tarjetas con el mismo botón `Ver ejemplo`.

| Caso | Encabezado | Cuerpo | Pie |
| --- | --- | --- | --- |
| No es comprobante | `🤔 Eso no es un comprobante` | `Lo que veo es {whatISee}, no la pantalla de un banco.` (si `whatISee` viene vacío o raro: `No veo el monto ni el número de una transferencia.`) | `Mándame la pantalla donde el banco confirma el envío` |
| `borrosa` | `🔎 La foto salió movida` | `Las letras quedaron desenfocadas y no las alcanzo a leer.` | `Apoya el celular y espera un segundo antes de tomarla` |
| `lejana` | `🔎 La foto está muy lejos` | `Los datos quedan tan pequeños que no se distinguen.` | `Acércate hasta que la pantalla llene la foto` |
| `oscura` | `🔎 La foto quedó muy oscura` | `No se alcanza a ver el texto.` | `Sube el brillo o busca mejor luz` |
| `reflejo` | `🔎 Hay un reflejo encima` | `La luz tapa parte de los datos.` | `Gira el celular para que la luz no pegue de frente` |
| `cortada` | `🔎 La foto quedó recortada` | `Falta un pedazo del comprobante.` | `Que entre completo, del monto a la referencia` |
| `tapada` | `🔎 Algo tapa el comprobante` | `Un dedo o una notificación cubre los datos.` | `Revisa que no quede nada encima` |
| Sin motivo | `🔎 No alcanzo a ver qué me mandaste` | `La imagen no se distingue lo suficiente.` | `Mejor una captura que una foto a la pantalla` |
| No completada | `⚠️ Esa transferencia no se ha hecho` | `Es la pantalla de antes de confirmar: todavía tiene los botones de enviar o cancelar.` | `Necesito la del visto verde y el número de comprobante` |
| Modo prueba | `⚠️ Ese comprobante es de prueba` | `Dice modo prueba o demo, así que no es un pago real.` | `Mándame el comprobante del pago real` |
| Sin monto | `🔎 No veo el valor del pago` | `Se ve el comprobante, pero la cifra no se distingue.` | `Que el monto quede completo y enfocado` |

### 6.4 El veredicto

Las tres tienen botón **`Ver detalle`** → `${WEB_URL}/pagos?detalle={paymentId}`.

**✅ Verificado:**
- Encabezado: `✅ Pago verificado`
- Cuerpo: `Tu banco ya avisó este pago y el comprobante coincide.` + bloque de datos.
- Si lo aprobaron a mano en el panel, el encabezado es `✅ Pago verificado a mano` y la frase `Lo aprobaron en el panel, sin aviso del banco.` **Nunca digas «el banco confirmó» si no fue el banco.**

**⏳ Esperando al banco:**
- Encabezado: `⏳ Falta la confirmación del banco`
- Cuerpo: `El pago quedó anotado.` + bloque de datos + `A veces el banco tarda unos minutos. Apenas confirme, te escribo por aquí.`
- Guarda `pendingNotifiedAt = now()` justo **antes** de enviarlo. Después vuelve a leer el pago: si entre tanto quedó `VERIFIED`, manda el ✅ en su lugar.

**🔁 Ya estaba registrado** (duplicado), con botón al pago **original**:
- Encabezado: `🔁 Este pago ya estaba registrado`
- Cuerpo: monto, fecha y referencia del original + `Lo registraron el {fecha del original}. No lo sumé otra vez, así que la caja no queda inflada.`
- Si la evidencia es `SAME_PAYMENT` (posible, no segura): encabezado `🔁 Parece que este pago ya estaba`, y el cuerpo termina en `Quedó en Sospechosos para que el dueño lo revise.`

**🚫 Otra cuenta:**
- Encabezado: `🚫 Ese pago fue a otra cuenta`
- Cuerpo: `El comprobante dice que la plata llegó a {destino}, y esa no es una cuenta de {negocio}.` + bloque de datos.
- Pie: `No entregues el pedido hasta revisarlo`
- Botón: `Ver detalle` → `${WEB_URL}/sospechosos?detalle={attemptId}`

**Extra, consejo del nombre:** si el pago quedó sin `payerName`, pie `Tip: escribe el nombre del cliente en la foto` (60 caracteres).

**Si no se pudo guardar la imagen** (Storage falló): registra el pago igual y agrega al final `No alcancé a guardar la imagen. Si me la reenvías, la adjunto a este pago.` Si la reenvía y el sha256 es el de un pago sin `receiptPath`, adjúntala y responde `✅ *Comprobante guardado*`.

**Error inesperado** (la IA o la base se cayeron):
```
🛠️ *No pude revisar este comprobante*

Algo falló de nuestro lado. Mándamelo otra vez en un minuto.
```
Regla dura: **si algo no se reconoce, nunca se responde como verificado.**

### 6.5 Avisos que manda el bot después (por eventos)

Suscríbete a `events` de `api/src/events.ts`. Solo se escribe si `payment.reportedByPhone` existe **y** `payment.pendingNotifiedAt` está lleno (el cajero está esperando una respuesta).

**`payment.verified`** → tarjeta en hilo al mensaje original (`waMessageId`), botón `Ver detalle`:
- Encabezado: `✅ Ya entró`
- Cuerpo: `El banco confirmó el pago.` + bloque de datos.

**`payment.not_found`** → tarjeta, botón `Ver detalle`:
- Encabezado: `⚠️ Pago no confirmado`
- Cuerpo: `Pasó la espera y el banco no ha reportado este pago. Mejor no entregues el pedido hasta confirmarlo.` + bloque de datos.
- Pie: `Si sí entró, el dueño lo puede aprobar en el panel`

Si un aviso del banco llega tarde y verifica un pago que estaba `NOT_FOUND`, sale igual el `✅ Ya entró`.

**Ventana de 24 h de WhatsApp:** solo se puede mandar texto libre hasta 24 h después del último mensaje del cajero. Los avisos de arriba caen siempre dentro de la ventana. El resumen diario (extra) necesita una plantilla aprobada; en el sandbox, prueba con texto.

## 7. El asistente del dueño (extra, después del MVP)

Solo para `OWNER`. Usa `generateText` del AI SDK con herramientas que leen la base del negocio de quien escribe, **nunca** de otro negocio:

| Herramienta | Devuelve |
| --- | --- |
| `resumenDelDia({ fecha? })` | total recibido, cuántos pagos por estado |
| `buscarPagos({ texto?, monto?, desde?, hasta?, estado? })` | hasta 10 pagos |
| `sospechososAbiertos()` | intentos `OPEN` |

Preguntas que tiene que contestar bien: «¿cuánto entró hoy?», «¿llegó lo de Carlos?», «¿hay algo raro?», «¿cuántos pagos van sin confirmar?». Reglas del prompt: responder corto, con montos en formato `$45.000`, en hora de Bogotá, sin inventar cifras (si la herramienta no lo trae, decir que no lo encuentra). El mismo módulo responde en `POST /api/v1/assistant` para el panel.

## 8. Cronograma

| Hora | Hito |
| --- | --- |
| 8:00–8:45 | Kapso sandbox, túnel, webhook recibiendo y contestando «recibido» en hilo. Los 3 celulares unidos al sandbox |
| 8:45–9:30 | Normalizar, anti-bucle, idempotencia, identificar al miembro (con un `Member` sembrado a mano), saludo y fuera de tema |
| 9:30–11:00 | Descargar, sha256, subir a Storage, IA con esquema, validaciones y sus mensajes. Probar con 10 capturas reales de `api/fixtures/receipts/` |
| 11:00 | **Hito:** la foto entra, se lee bien y queda guardada |
| 11:00–12:30 | Duplicados, crear el pago, `matchPayment`, las tres tarjetas del veredicto |
| 12:30–13:30 | Eventos: «ya entró» y «no confirmado». Prueba punta a punta con una transferencia real |
| 13:30 | **Demo completa** |
| 13:30–15:00 | Otra cuenta, PDF, asistente del dueño |
| 15:00 | Congelado. Grabar el video de respaldo de la conversación |

## 9. Pruebas que tienen que pasar

1. Captura de Nequi real → monto, fecha, hora y referencia correctos.
2. La misma captura otra vez → 🔁 en menos de 2 s y sin llamar a la IA.
3. La misma foto tomada con otro celular (otro sha256) → 🔁 por referencia.
4. Foto de un plato → 🤔 «Lo que veo es un plato de comida…».
5. Pantalla de «¿Confirmas la transferencia?» → ⚠️ no se ha hecho.
6. Comprobante de `$2,00` → se registra como **2**, no 200 ni 2000.
7. Número que no está en `Member` → 🔒 una vez; el segundo mensaje no tiene respuesta.
8. Mandar «hola» → saludo con el nombre del miembro, no el del perfil de WhatsApp.
9. Pago con aviso ya en la base (usa `POST /api/v1/dev/notice` antes) → ✅ al instante.
10. Pago sin aviso → ⏳, y después `POST /dev/notice` con ese monto → llega el `✅ Ya entró` en el mismo hilo.

## 10. Errores típicos

- **El bot se contesta a sí mismo:** faltó la guarda de dirección entrante.
- **Dos respuestas al mismo mensaje:** Kapso reintentó porque respondiste el webhook después de procesar. Responde 200 primero y procesa después.
- **El monto sale ×100:** usaste el número de la IA en vez de `parseCop(amountText)`.
- **Hora corrida 5 horas:** armaste el ISO sin `-05:00`. Usa `toBogotaIso`.
- **La imagen de Meta da 404 a los minutos:** usaste la URL de Meta. Usa la de Kapso y descárgala de inmediato.
- **Llega el «ya entró» y también el ✅:** escribiste `pendingNotifiedAt` después de enviar, o no releíste el pago antes de mandar el ⏳.
