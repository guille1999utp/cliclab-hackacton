# Guía de la app Android · Nicolás

> Para Nicolás y su IA. Antes lee `PLAN.md` entero, sobre todo el modelo de datos (§6), el contrato de la API (§7) y los estados (§8). Esta guía dice cómo construir la app Android: qué hace, qué no hace, qué permisos pide, cada pantalla con sus textos, el módulo nativo que lee los SMS y las notificaciones de los bancos, cómo se vincula con el negocio y cómo sale el APK.

## 1. Tu frente en una frase

La app convierte el celular del negocio en un sensor: cuando el banco avisa un pago por **notificación de su app** (Nequi, Daviplata, Bancolombia…) o por **SMS**, la app se lo manda al API en segundos, y el bot ya puede decir «Verificado» sin esperar el correo.

**Por qué importa:** el vendedor de la plaza cobra casi todo por Nequi, Daviplata o Bre-B, y esos pagos avisan con una notificación o un SMS, no con un correo. Sin esta app, el producto no ve la mayoría de los pagos de su público.

## 2. Qué hace y qué no

**Hace:**
- Se vincula a un negocio con un código de 6 dígitos que muestra el panel. Sin login con Google en el celular.
- Lee las notificaciones de las apps de los bancos del catálogo y los SMS de los bancos, **filtra en el teléfono** y manda solo los avisos de banco al API.
- Funciona con la app cerrada (deslizada fuera de recientes) y después de reiniciar el celular.
- Si no hay señal, guarda el aviso y lo reintenta, con la hora original.
- Muestra si está conectada, qué permisos faltan y los últimos avisos que mandó.

**No hace (no lo construyas):**
- No muestra pagos, ni tablero, ni comprobantes: eso es el panel. Un botón **Abrir panel** abre el navegador.
- No manda SMS, no lee contactos, no lee el historial de SMS (`READ_SMS`): solo lo que llega desde que se da el permiso (`RECEIVE_SMS`).
- No tiene versión iPhone. Apple no deja a ninguna app leer SMS ni notificaciones de otras apps.
- No se publica en Play Store hoy: se instala el APK a mano.
- No manda notificaciones push al dueño: ese aviso ya lo da WhatsApp («✅ Ya entró»).

## 3. Qué es tuyo y qué no

Tuyo: todo `mobile/` en la raíz del repo (al lado de `api/` y `web/`), con su propio `package.json`. Nada de workspaces.

No es tuyo:
- Los endpoints de vinculación y de avisos del celular (`/api/v1/devices/*`, `/api/v1/ingest/phone`): los hace Kevin en el API (`GUIA-API.md` §10). Tú los consumes. Mientras no existan, trabajas contra el servidor de mentira de §11.
- La tarjeta **Celulares Android** del panel, donde sale el código: también Kevin (`GUIA-PANEL.md` §5.7).
- El catálogo de bancos: está en la base de datos y es privado. La app solo trae nombre y color; a quién escuchar se lo manda el API al vincularse. Si falta un banco, avisas en el grupo.

## 4. Stack

| Pieza | Elección |
| --- | --- |
| Base | Expo, última versión estable (`npx create-expo-app@latest mobile --template blank-typescript`) |
| Navegación | `expo-router` (4 pantallas) |
| Build | **development build** con `expo-dev-client`. Expo Go **no sirve**: leer SMS y notificaciones es código nativo |
| Módulo nativo | módulo local de Expo en Kotlin: `npx create-expo-module@latest --local capture` → `mobile/modules/capture/` |
| Guardar el token | `expo-secure-store` (copia de JS) + `SharedPreferences` privadas (copia que lee el código nativo con la app cerrada) |
| Reintentos | WorkManager (`androidx.work:work-runtime-ktx`) dentro del módulo |
| Estilos | `StyleSheet` o NativeWind, lo que vayas más rápido. Paleta, letras, íconos, logo y animaciones: [GUIA-DISENO-APP](GUIA-DISENO-APP.md) |
| Identificador | `applicationId` / `android.package`: `co.sientro.app`. Nombre visible: el de `APP_NAME` |

**Por qué el envío sale de Kotlin y no de JavaScript:** cuando llega el SMS, la app casi siempre está cerrada y no hay React Native vivo. Android despierta solo al receptor nativo; ese código filtra, arma el cuerpo y hace el `POST`. JavaScript solo configura (guarda token y listas) y muestra el estado.

### Carpetas

```
mobile/
  app.json                 nombre, ícono, android.package, permisos, allowBackup:false
  eas.json                 solo si usas EAS (ver §12)
  app/
    _layout.tsx            decide a dónde ir según haya token o no
    index.tsx              redirige a /vincular o /inicio
    vincular.tsx           código de 6 dígitos
    permisos.tsx           notificaciones, SMS, batería
    inicio.tsx             estado, actividad, prueba, abrir panel, desvincular
  src/
    api.ts                 fetch al API con el token
    config.ts              APP_NAME, API_URL (EXPO_PUBLIC_API_URL), WEB_URL
    pairing.ts             guardar / leer / borrar la vinculación
    capture.ts             envoltorio tipado del módulo nativo
    banks.ts               nombre y color de cada banco
    bancos.json            solo nombre y color
  modules/capture/
    expo-module.config.json
    android/build.gradle
    android/src/main/AndroidManifest.xml
    android/src/main/java/co/sientro/capture/
      CaptureModule.kt     funciones que ve JavaScript
      CaptureConfig.kt     guarda y lee la configuración (SharedPreferences)
      SmsReceiver.kt       recibe los SMS
      BankAlertsService.kt   recibe las notificaciones
      Sender.kt            POST + cola de reintentos (WorkManager)
      ActivityLog.kt       los últimos 20 envíos, para la pantalla de inicio
      Settings.kt          abrir los ajustes de notificaciones, batería e inicio automático
  scripts/
    mock-api.mjs           servidor de mentira (§11)
```

## 5. El flujo completo

```
Panel (Kevin) ─► Ajustes → Celulares Android → «Conectar un celular» ─► código 482913 (vence en 10 min)
                                                                          │
App ─► /vincular: escribe 482913 ─► POST /devices/pair ─► { deviceToken, business, capture }
     ─► guarda token + listas (JS y nativo) ─► /permisos ─► /inicio
                                                                          │
Nequi publica «Recibiste $2.000 de JUAN» ─► BankAlertsService ─► ¿es de un banco? ¿trae cifra? ¿repetida?
Llega SMS del <número del banco> ─────────────────────► SmsReceiver ──────────────► ¿remitente o palabra de banco?
                                                                          │ sí
                                             Sender: POST /ingest/phone (Bearer token) ─► 2xx listo
                                                        sin señal / 5xx ─► WorkManager reintenta
                                                                          │
API ─► arma el BankNotice (channel PUSH o SMS) ─► motor de cruce ─► bot: «✅ Ya entró»
```

## 6. Permisos

| Permiso | Para qué | Cómo se da | Nota |
| --- | --- | --- | --- |
| `RECEIVE_SMS` | recibir los SMS que llegan desde ahora | diálogo normal del sistema | **Nunca** `READ_SMS` (daría todo el historial) |
| Acceso a notificaciones (`BIND_NOTIFICATION_LISTENER_SERVICE`, lo declara el servicio) | leer las notificaciones de las apps de los bancos | no hay diálogo: se enciende en **Ajustes → Notificaciones → Acceso a notificaciones**. La app solo lleva hasta ahí y pregunta si quedó | |
| `INTERNET` | mandar el aviso | automático | |
| Ahorro de batería e inicio automático | que el sistema no la duerma | la app abre la lista de optimización de batería y, en Xiaomi/Huawei/Oppo/Vivo/Samsung, la pantalla de inicio automático del fabricante | No uses `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`; abre la lista (`ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`) |

**No pidas** cámara, contactos, ubicación ni micrófono. En `app.json` pon `"allowBackup": false`: sin eso, el token viaja en la copia de seguridad a Google Drive.

### ⚠️ La trampa del APK instalado a mano (Android 13+)

Un APK que se instala desde el navegador o el gestor de archivos queda con **«Configuración restringida»**: el interruptor de **Acceso a notificaciones** sale gris, y en Android 15 también puede bloquear el SMS.

- Se desbloquea en **Ajustes → Apps → SíEntró → menú ⋮ (arriba a la derecha) → Permitir configuración restringida**, y después se vuelve a la pantalla de permisos.
- Instalar con `adb install` desde el computador normalmente no la activa. Para la demo, instala así.
- Play Protect puede advertir al instalar: **Más detalles → Instalar de todas formas**.

La pantalla de permisos tiene que explicarlo (texto en §8.2).

## 7. Vinculación con el negocio

Sin login con Google en el celular. El OAuth en una app nativa necesita enlaces de vuelta, y eso se come horas.

1. El dueño, en el panel: **Ajustes → Celulares Android → Conectar un celular**. El API crea un código de 6 dígitos que vence en 10 minutos (uno activo por negocio; pedir otro anula el anterior).
2. En la app: escribe el código → `POST /api/v1/devices/pair` con `{ code, name, model }`.
   - `name`: el nombre del dispositivo (`Build.MODEL`, desde `expo-device`: «Galaxy A15»).
   - Respuesta `200`:
     ```json
     {
       "deviceToken": "dv_…",
       "business": { "name": "Frutas Doña Rosa" },
       "webUrl": "https://…",
       "capture": {
         "smsSenders": ["<números de la tabla Bank>"],
         "smsKeywords": ["Bancolombia", "Nequi", "…"],
         "packages": ["<paquete de la app>", "…"],
         "bankNames": ["Nequi", "DaviPlata", "…"]
       }
     }
     ```
   - `400 INVALID_CODE` → «Ese código no sirve o ya venció. Pide uno nuevo en el panel.»
   - `429` → «Demasiados intentos. Espera un minuto.»
3. La app guarda la vinculación en dos sitios:
   - `expo-secure-store` (la copia de JS, para las pantallas);
   - el módulo nativo con `configure(...)`, que la escribe en `SharedPreferences` privadas (la copia que lee el receptor con la app cerrada).
4. Desde ahí, toda llamada del celular lleva `Authorization: Bearer <deviceToken>`.
5. **El token es la credencial del negocio:** con él se pueden inyectar avisos de pago. Nunca en logs (ni `console.log`, ni `Log.d` de Kotlin), nunca en la URL, nunca en AsyncStorage.

**Desvincular:** desde la app (`DELETE /api/v1/devices/me`) o desde el panel. En los dos casos la app borra la configuración nativa y la de JS. Si el API responde `401` a un aviso, el envío se descarta (no se reintenta) y la próxima vez que se abra la app, `GET /devices/me` también da `401` → la app borra todo y vuelve a `/vincular` con el aviso «Este celular se desvinculó desde el panel.»

**Servidor:** la URL del API va en `EXPO_PUBLIC_API_URL` al compilar. Agrega un ajuste escondido (mantener presionado el logo de `/vincular` 2 s) con un campo **Servidor** para cambiarla sin recompilar, por si la de Railway cambia o hay que usar el túnel. Se guarda junto a la vinculación y el módulo nativo la usa.

## 8. Pantallas y textos

Cómo se ven y se mueven: [GUIA-DISENO-APP](GUIA-DISENO-APP.md), con lámina y archivos en `guias/marca/`.

Todo en español, tuteando, frases cortas. Montos con formato colombiano (`$45.000`) y horas en Bogotá (`3:41 p. m.`).

### 8.1 `/vincular`

- Logo y nombre arriba.
- Título: **Conecta este celular a tu negocio**
- Texto: «Así, cuando tu banco te avise un pago por notificación o por mensaje de texto, lo confirmamos en segundos.»
- Campo de 6 dígitos (teclado numérico, se envía solo al completar el sexto).
- Botón: **Conectar** (spinner dentro del botón mientras va).
- Ayuda debajo: «¿Dónde está el código? En el panel: Ajustes → Celulares Android → Conectar un celular.»
- Errores: los de §7. Sin internet: «No hay conexión. Revisa tus datos o el wifi y vuelve a intentar.»
- Al vincular: toast «Listo, quedaste conectado a {negocio}.» → `/permisos`.

### 8.2 `/permisos`

Título: **Dos permisos y listo**. Texto: «Con estos permisos tu celular nos avisa apenas tu banco confirma un pago, aunque la app esté cerrada.»

**Tarjeta 1 · Notificaciones de tus bancos** (va primero: es la que cubre Nequi y Daviplata)
- Texto: «Para leer los avisos que te mandan las apps de tus bancos, como Nequi, Daviplata o Bancolombia. Las demás notificaciones se descartan en tu celular.»
- Botón: **Abrir ajustes** → `openNotificationAccessSettings()`. Al volver a la app (`AppState` → `active`) se revisa `hasNotificationAccess()`.
- Encendido: insignia verde **Activo**.
- Si después de abrir ajustes sigue apagado, se muestra debajo: «¿El interruptor sale gris? Ve a Ajustes → Apps → {APP_NAME} → ⋮ → Permitir configuración restringida, y vuelve aquí.»

**Tarjeta 2 · Mensajes de texto del banco**
- Texto: «Algunos bancos avisan los pagos por SMS. Los revisamos aquí, en tu celular, y solo nos llegan los de tu banco.»
- Antes del diálogo del sistema, una hoja de divulgación (es lo que pide Google y además es la verdad):
  - **Qué hacemos:** «Recibimos los SMS que lleguen desde ahora. Los filtramos aquí, en tu celular. Solo sale el mensaje si es de un banco. Solo para confirmar pagos.»
  - **Lo que no hacemos:** «No leemos tus mensajes anteriores. No mandamos mensajes en tu nombre. No leemos tus contactos.»
  - Botones: **Continuar** (lanza `requestSmsPermission()`) y **Ahora no**.
- Negado dos veces (Android ya no muestra el diálogo): «Actívalo en Ajustes → Apps → {APP_NAME} → Permisos → SMS.» con botón **Abrir ajustes de la app**.

**Tarjeta 3 · Que el celular no la duerma** (solo si la marca es Xiaomi, Redmi, POCO, Huawei, Honor, Oppo, Realme, OnePlus, Vivo, Samsung, Tecno o Infinix, o si la app no está fuera del ahorro de batería)
- Texto: «Algunos celulares apagan las apps para ahorrar batería y ahí se pierden los avisos. Se arregla una sola vez.»
- Botón **Quitar ahorro de batería** → abre la lista; ayuda: «Busca {APP_NAME} y elige «Sin restricciones» o «No optimizar».»
- Botón **Permitir inicio automático** (si hay pantalla del fabricante) → ayuda: «Busca {APP_NAME} y enciende «Inicio automático».»
- Botón de cierre: **Ya lo hice**.

Abajo: botón principal **Seguir** (activo aunque falte alguno; con al menos uno de los dos permisos ya sirve) → `/inicio`.

### 8.3 `/inicio`

- Arriba: nombre del negocio y «Este celular: {modelo}».
- **Estado** (dos filas con punto de color):
  - «Notificaciones de tus bancos · Activo» / «Apagado — Activar» (lleva a `/permisos`).
  - «Mensajes de texto del banco · Activo» / «Apagado — Activar».
  - Si los dos están apagados, una franja ámbar: «Así no nos llega ningún aviso. Activa al menos uno.»
- **Último aviso que confirmamos** (de `GET /devices/me` → `lastNotice`): «$45.000 · Nequi · 3:41 p. m.» con la insignia de estado de `PLAN.md` §8. Sin avisos: «Todavía no nos llega ningún aviso desde este celular. Pídele a alguien que te pase $1.000 por Nequi.»
- **Actividad en este celular** (de `getActivity()` del módulo, los últimos 20, nuevos primero). Cada fila: hora, banco o remitente, el monto si se ve en el texto, y el resultado:
  - «Enviado» (verde);
  - «En cola, sin señal» (ámbar);
  - «Rechazado» (rojo, el API respondió 4xx).
  - Lo que se descartó en el teléfono (SMS personal, notificación sin cifra) **no** aparece: nunca se guarda.
- Botón **Probar conexión** → `POST /ingest/phone` con `source: "test"`. Toast «El panel ya ve este celular.» o el error.
- Botón **Abrir panel** → `Linking.openURL(webUrl)`.
- Enlace rojo discreto: **Desvincular este celular** → confirmación «¿Desvincular? Este celular deja de mandar los avisos de tu banco a {negocio}.» → **Desvincular** / **Cancelar**.
- Al entrar y al volver a primer plano: refresca `GET /devices/me` y los permisos. Con la pantalla abierta, cada 10 s. Si `capture` cambió (otro banco en el catálogo), vuelve a llamar `configure(...)`.

### 8.4 Menú de desarrollo (para la demo y las pruebas)

Mantener presionado el número de versión al pie de `/inicio` durante 2 s:
- **Simular notificación de Nequi**: manda por el mismo camino nativo un aviso `source: "push"`, `sender: "Nequi"`, `app: "<paquete de la app>"`, texto «Nequi: Recibiste $2.000. JUAN PEREZ te envió $2.000» con la hora actual. Es el plan B de la demo si nadie puede transferir.
- **Ver servidor actual** y **Cambiar servidor** (lo mismo que en `/vincular`).

## 9. El módulo nativo (`modules/capture`)

### 9.1 Lo que ve JavaScript

| Función | Qué hace |
| --- | --- |
| `configure({ apiUrl, token, smsSenders, smsKeywords, packages, bankNames })` | guarda todo en `SharedPreferences` privadas y llama `requestRebind` del lector de notificaciones |
| `clear()` | borra la configuración. Sin configuración, el receptor y el lector no hacen nada |
| `isConfigured(): boolean` | hay configuración guardada |
| `hasSmsPermission(): boolean` · `requestSmsPermission(): Promise<boolean>` | `RECEIVE_SMS` |
| `hasNotificationAccess(): boolean` | lee `Settings.Secure "enabled_notification_listeners"` y busca el componente propio |
| `openNotificationAccessSettings(): boolean` | Android 11+: `ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS` con el componente; si falla, la lista general |
| `getKeepAliveStatus()` | `{ manufacturer, brand, ignoringBatteryOptimizations, needsAutostart, hasAutostartScreen }` |
| `openBatterySettings()` · `openAutostartSettings()` | abren esas pantallas; devuelven `false` si no existen, nunca lanzan |
| `getActivity(): Entry[]` | los últimos 20 envíos `{ at, channel, sender, preview, result }`; `preview` = primeros 80 caracteres |
| `sendTest(kind: "test" \| "push-nequi")` | manda un aviso de prueba por el mismo `Sender` |

En `src/capture.ts` usa `requireOptionalNativeModule("Capture")`: devuelve `null` en vez de reventar si el módulo no está compilado (Expo Go, un build viejo). En ese caso, las pantallas muestran «Esta versión de la app no trae el lector. Instala el APK nuevo.»

### 9.2 `AndroidManifest.xml` del módulo

- `RECEIVE_SMS` e `INTERNET`. Nada más.
- `<receiver>` para `android.provider.Telephony.SMS_RECEIVED`, `exported="true"`, con **`android:permission="android.permission.BROADCAST_SMS"`**: sin eso, cualquier app instalada podría mandarle un «SMS» falso y fabricar un pago. Sin `android:priority`.
- `<service>` del lector, `exported="true"`, con **`android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE"`** y el `intent-filter` `android.service.notification.NotificationListenerService`. Su `android:label` es lo que el usuario ve en Ajustes: «{APP_NAME} · avisos de tus bancos».
- `<queries>` con la intención `MAIN`/`LAUNCHER` (desde Android 11 no se puede leer el nombre de una app ajena sin declararla; así no hace falta nombrar las de los bancos) y los paquetes de las pantallas de inicio automático (`com.miui.securitycenter`, `com.huawei.systemmanager`, `com.coloros.safecenter`, `com.vivo.permissionmanager`, `com.samsung.android.lool`…). **No** uses `QUERY_ALL_PACKAGES`.

### 9.3 `SmsReceiver`

1. Si la acción no es `SMS_RECEIVED` o no hay configuración → salir.
2. `Telephony.Sms.Intents.getMessagesFromIntent(intent)`. **Une todos los trozos antes de filtrar:** un SMS de más de 160 caracteres llega partido, y la palabra «Bancolombia» puede quedar en un trozo y el monto en otro.
3. Filtro, en el teléfono: pasa si el remitente es uno de `smsSenders` **o** si el texto contiene una de `smsKeywords`. Es un **O** a propósito: los códigos cortos cambian entre operadores. Compara en minúsculas y sin tildes (`Normalizer` NFD + quitar `\p{Mn}`).
4. Toma `receivedAt = System.currentTimeMillis()` **ahora** y mételo en el cuerpo, en ISO UTC. Así un reintento de horas después lleva la hora real del aviso. No uses la hora del centro de mensajes: algunos operadores la sellan con la zona mal.
5. Cuerpo: `{ "source": "sms", "sender": "<número del banco>", "text": "…", "receivedAt": "2026-12-19T20:41:05.123Z" }`.
6. `goAsync()` y envío en un hilo. **El receptor muere al salir de `onReceive`**, así que sin `goAsync` el envío se corta a la mitad en los celulares lentos.
7. Ponle reloj: a los **8 s** suelta el broadcast pase lo que pase y encola el aviso. Android da 10 s, y `connectTimeout` no cubre el DNS: un DNS colgado no termina nunca y el sistema mata la app (ANR). Si el reloj gana y el intento también llega, el API lo bota como repetido.

### 9.4 `BankAlertsService`

En `onNotificationPosted(sbn)`, todo dentro de `try/catch`:
1. Descarta: tu propio paquete, `FLAG_GROUP_SUMMARY` (repite lo de sus hijas), `isOngoing` (música, descargas).
2. **¿Es de un banco?** Primero por paquete (`packages`), que es lo fiable. Si no está, por el **nombre de la app** contra `bankNames`, como palabra entera.
   - El nombre se lee con `packageManager.getApplicationLabel`.
   - Si falla (paquete no declarado en `<queries>`), sale de `notification.extras["android.appInfo"]`.
3. Arma el texto: `"<App>: <título>. <texto>"`.
   - Texto = `EXTRA_BIG_TEXT`, si no `EXTRA_TEXT`, si no los renglones de `EXTRA_TEXT_LINES`.
   - Omite el título si es igual al nombre de la app.
   - Máximo 1.800 caracteres.
   - El nombre de la app va delante porque la notificación casi nunca nombra a su banco («Recibiste $50.000 de JUAN»).
4. **Sin una cifra, no sale:** si el texto no tiene ningún dígito, es una promoción o un recordatorio.
5. **Repetidas:** las apps actualizan su notificación y Android la vuelve a entregar. Guarda en memoria `paquete|hash(texto)` y no reenvíes lo mismo en 10 minutos (máximo 64 entradas).
6. `receivedAt` = `sbn.postTime` si es creíble (mayor que 0 y no más de 5 min en el futuro); si no, ahora.
7. Cuerpo: `{ "source": "push", "sender": "Nequi", "app": "<paquete de la app>", "text": "Nequi: Recibiste $2.000. …", "receivedAt": "…" }`.
8. Envío en un hilo con `Sender.sendOrQueue`. El servicio vive mientras el permiso esté encendido, así que aquí no hace falta `goAsync`.

### 9.5 `Sender`

- `HttpURLConnection` (`POST`) a `{apiUrl}/api/v1/ingest/phone`, con cabeceras `Authorization: Bearer <token>` y `Content-Type: application/json`. Tiempos: conexión 4 s, lectura 5 s.
- Resultado:

  | Respuesta | Resultado | Qué pasa |
  | --- | --- | --- |
  | `2xx` | `SENT` | listo |
  | `408`, `429`, `5xx` o error de red | `RETRY` | se encola |
  | Cualquier otro `4xx` (token revocado, cuerpo inválido) | `DROP` | no se reintenta |

- La cola: `OneTimeWorkRequest` con condición de red `CONNECTED`, backoff exponencial desde 30 s y máximo 10 intentos.
- **La tarea guarda solo el cuerpo y el canal, nunca el token ni la URL.** Al ejecutarse, lee la configuración actual. Así, si el celular se desvinculó mientras esperaba, el reintento no tiene a dónde mandar y termina sin hacer nada.
- Cada intento escribe una línea en `ActivityLog`: canal, remitente, preview y resultado. Nunca el texto completo, nunca el token.
- Logs de Kotlin: solo el tipo de error (`e.javaClass.simpleName`). Ni el texto, ni la URL, ni el token.

### 9.6 Inicio automático y batería

`needsAutostart` = la marca (`Build.MANUFACTURER` o `Build.BRAND`, en minúsculas) está en la lista de §8.2.

En esos celulares, si el inicio automático está apagado, **Android no le entrega el SMS a la app hasta que alguien la abra**, y el aviso se pierde sin ruido.

Ninguna API dice si está encendido. Lo único posible es llevar a la persona a la pantalla:
- intenta los `ComponentName` conocidos de cada fabricante;
- si ninguno abre, abre la ficha de la app (`ACTION_APPLICATION_DETAILS_SETTINGS`).

## 10. Lo que manda el celular y lo que hace el API (para que cuadre con Kevin)

`POST /api/v1/ingest/phone`, cabecera `Authorization: Bearer <deviceToken>`:

| Campo | Tipo | Nota |
| --- | --- | --- |
| `source` | `"sms"` \| `"push"` \| `"test"` | |
| `sender` | string | número corto del SMS, o nombre de la app del banco |
| `app` | string? | paquete Android, solo en `push` |
| `text` | string | el SMS completo, o «App: título. texto» |
| `receivedAt` | string? | ISO UTC de cuando llegó al celular |

Respuestas:

| Respuesta | Cuándo |
| --- | --- |
| `200 { ok: true, noticeId }` | aviso guardado |
| `200 { ok: true, ignored: "<motivo>" }` | el API lo descartó: repetido, no es plata que entró, no es de un banco… El celular lo marca «Enviado»: llegó bien |
| `200 { ok: true, test: true }` | era una prueba |
| `401` | token inválido o revocado |

El API hace lo demás:
- reconoce el banco (por `app`, por el remitente y, si no, por el nombre del banco en el texto);
- pasa el texto por la misma IA de avisos que el correo;
- deduplica;
- junta el SMS y la notificación del mismo pago;
- corre el cruce.

**Ojo al probar:** un SMS que venga de un celular normal (7 dígitos o más) el API lo descarta como «no es de un banco», aunque diga «Nequi: recibiste…». Si no, cualquiera se confirmaría un pago escribiéndose un mensaje. La app lo muestra «Enviado», pero no crea pago. Para probar usa un remitente corto (`adb emu sms send <número del banco> …`) o el menú de desarrollo de §8.4.

Para el bot no cambia nada: el aviso entra al mismo camino y sale el «✅ Ya entró».

## 11. Trabajar antes de que exista el API

`mobile/scripts/mock-api.mjs` (Node, sin dependencias, puerto 4100):
- `POST /api/v1/devices/pair`: con código `000000` devuelve un token falso, `business.name = "Negocio de prueba"` y las listas armadas desde `privado/bancos.json`, que no está en el repositorio. Con otro código, `400 INVALID_CODE`.
- `GET /api/v1/devices/me` → estado falso.
- `POST /api/v1/ingest/phone` → imprime el cuerpo bonito en la consola y responde `200`.

Desde el emulador, el computador es `http://10.0.2.2:4100`. Desde un celular por USB: `adb reverse tcp:4100 tcp:4100` y `http://localhost:4100`.

**Probar sin transferir plata:**
- SMS en el emulador: `adb emu sms send <número del banco> "Bancolombia: Recibiste una transferencia por $45.000 de JUAN PEREZ en tu cuenta *1234."`
- Notificación (emulador o celular): `adb shell cmd notification post -S bigtext -t "Nequi" prueba "Recibiste \$2.000 de JUAN PEREZ"`. Esa notificación la publica el paquete `com.android.shell`, así que en builds de desarrollo agrega `com.android.shell` a `packages` (solo si `__DEV__`).
- Lo real: que alguien te pase $1.000 por Nequi a un celular con la app.

A las 11:00 cambias `EXPO_PUBLIC_API_URL` al API de Kevin (túnel o Railway) y pruebas con un código de verdad del panel.

## 12. Compilar y sacar el APK

**Primero lo primero (8:00–8:45):** que un build de desarrollo, aunque esté vacío, abra en un celular real. Si la cadena de herramientas falla, mejor saberlo a las 8:30 que a la 1:00.

**Opción A, local (recomendada: no hay cola):**
1. Necesitas JDK 17 y el Android SDK (Android Studio). Revisa `java -version` y `echo $ANDROID_HOME`.
2. `npx expo install expo-dev-client expo-secure-store expo-router expo-device expo-constants expo-linking`
3. `npx expo prebuild -p android` y luego `npx expo run:android` (celular por USB con depuración activada, o emulador).
4. Cada vez que toques Kotlin o el manifest: otra vez `npx expo run:android`. Los cambios de JS llegan con recarga en caliente.
5. APK para instalar: `cd android && ./gradlew assembleRelease` → `android/app/build/outputs/apk/release/app-release.apk`. La plantilla de Expo lo firma con la llave de depuración, y para instalarlo a mano sirve.
6. Instalar: `adb install -r app-release.apk`.

**Opción B, EAS (si no hay Android SDK):**
- Cuenta de Expo **nueva** para el hackathon.
- Perfil `preview` en `eas.json` con `"android": { "buildType": "apk" }` y `"env": { "EXPO_PUBLIC_API_URL": "…" }`.
- `eas build -p android --profile preview`.
- En el plan gratis la cola puede pasar de 30 minutos: lanza el build antes de necesitarlo.

**No subas el APK al repo.** Se pasa por WhatsApp o por `adb`. Después de las 4:00 p. m., si quieren, se adjunta a un Release de GitHub.

`.gitignore` de `mobile/`: `android/`, `ios/`, `node_modules/`, `.env`, `*.apk`, `*.aab`, `*.keystore`. Si haces `prebuild`, la carpeta `android/` se regenera; lo que importa vive en `app.json` y en `modules/`.

## 13. Cronograma

| Hora | Hito |
| --- | --- |
| 8:00–8:45 | `create-expo-app`, dev client, `create-expo-module --local capture`, **primer build en un celular real** |
| 8:45–10:00 | `CaptureConfig`, `SmsReceiver`, `Sender` sin cola; `mock-api.mjs`; prueba con `adb emu sms send` |
| 10:00–11:00 | `BankAlertsService`; prueba con `adb shell cmd notification post` y una notificación real de Nequi |
| 11:00 | **Hito:** un SMS y una notificación de banco llegan al servidor de mentira con el cuerpo correcto, con la app cerrada |
| 11:00–12:30 | Pantallas `/vincular`, `/permisos`, `/inicio`; vinculación real contra el API de Kevin |
| 12:30–13:30 | Cola de WorkManager, `ActivityLog`, tarjeta de batería e inicio automático, menú de desarrollo |
| 13:30 | **Demo completa:** pago real por Nequi → notificación → bot «✅ Ya entró» |
| 13:30–15:00 | APK de release instalado en el celular de la demo, permisos dados, ícono y nombre finales; grabar el video de respaldo |
| 15:00 | Congelado |

## 14. Pruebas que tienen que pasar

1. SMS de `<número del banco>` con «Bancolombia… $45.000» → un `POST` con `source: "sms"`, el texto entero y `receivedAt`.
2. SMS de más de 160 caracteres → **un** `POST` con el texto completo, no dos trozos.
3. SMS «hola, ¿vienes?» de un número personal → nada sale del teléfono, y nada en Actividad.
4. SMS de un remitente desconocido que dice «Nequi: recibiste $10.000» → sale (filtro **O**).
5. Notificación de Nequi con monto → `POST` con `source: "push"`, `app: "<paquete de la app>"` y texto «Nequi: …».
6. La misma notificación actualizada dos veces en un minuto → **un** `POST`.
7. Notificación de Nequi «Aprovecha tu crédito preaprobado» (sin cifras) → nada sale.
8. Notificación de WhatsApp o de cualquier app que no es banco → nada sale.
9. Modo avión → llega un SMS → se quita el modo avión → el aviso llega con el `receivedAt` original.
10. App deslizada fuera de recientes → el SMS y la notificación igual salen.
11. Celular reiniciado, sin abrir la app → siguen saliendo.
12. Desvincular desde el panel → el siguiente aviso recibe `401`, no se reintenta, y al abrir la app vuelve a `/vincular` con el aviso.
13. Código equivocado → «Ese código no sirve o ya venció…». Código vencido (más de 10 min) → lo mismo.
14. `grep -rn "Log\." modules/` no muestra ningún log con el texto, la URL o el token.

## 15. Errores típicos

- **«Funciona en desarrollo y no con la app cerrada».** El envío está en JavaScript. Muévelo a Kotlin (§9.3 y §9.4).
- **El SMS llega a la mitad o sin monto.** Se filtró trozo por trozo. Une los trozos primero.
- **Cualquier app puede «mandar» SMS falsos.** Al `<receiver>` le falta `android:permission="android.permission.BROADCAST_SMS"`.
- **El interruptor de notificaciones sale gris.** Configuración restringida del APK instalado a mano (§6).
- **En el Xiaomi o el Samsung de la demo no llega nada, y en el emulador sí.** Inicio automático y batería (§9.6). Revísalo en el celular de la demo antes de las 3:00 p. m.
- **El lector de notificaciones deja de recibir después de reinstalar.** Apaga y enciende el acceso a notificaciones, o llama `requestRebind` (lo hace `configure`).
- **ANR («La app no responde») al llegar un SMS.** Se esperó la respuesta del API dentro del receptor. Usa el reloj de 8 s.
- **La notificación llega tres veces.** Falta el filtro de repetidas en memoria (§9.4, paso 5).
- **`requireNativeModule` revienta la app en el emulador viejo.** Usa `requireOptionalNativeModule`.
- **El APK apunta a `localhost`.** `EXPO_PUBLIC_API_URL` se lee al compilar: recompila con la URL pública o usa el ajuste escondido de servidor.
- **Expo Go abre pero el módulo no existe.** Expo Go no sirve para esto; usa el development build.
