# App Android (Nicolás)

Convierte el celular del negocio en un sensor: lee las notificaciones de las apps de los bancos y los SMS, filtra en el teléfono y manda solo los avisos de banco al API. Guía completa: [`guias/GUIA-APP.md`](../guias/GUIA-APP.md). Diseño: [`guias/GUIA-DISENO-APP.md`](../guias/GUIA-DISENO-APP.md).

## Qué hay

- `app/`: pantallas con expo-router:
  - `/vincular`, `/permisos`.
  - `/inicio`: lo que entró hoy, aviso si falta un permiso, accesos rápidos e ingresos recientes.
  - `/ingresos`: lista paginada con periodo (Hoy, 7 días, 30 días, Todos) y filtro por estado.
  - `/pago/[id]`: detalle, datos del pago, por dónde avisó el banco y «Confirmar el pago».
  - `/comprobante`: sube el comprobante elegido en la hoja «Subir un comprobante» (cámara, fotos o una imagen guardada; el API solo lee imágenes, no PDF) a `POST /api/v1/receipts` con la imagen tal cual como cuerpo (su `Content-Type`, máximo 10 MB) y muestra el veredicto según `outcome`: `VERIFIED`, `PENDING`, `ATTACHED`, `DUPLICATE`, `WRONG_DESTINATION` o `REJECTED`.
  - `/bancos` («Mis bancos», desde la tarjeta de Conexiones): ve, agrega y quita las cuentas donde recibes (`GET /banks`, `GET|POST /accounts`, `DELETE /accounts/:id`); los últimos 4 dígitos solo se piden si el banco tiene `pideUltimos4`.
  - `/conexiones`, `/este-celular` (probar conexión, actividad, abrir panel, desvincular, versión) y `/sospechosos`.
- `src/panel-api.ts`: rutas del panel con el token del celular. Un 401/403 ahí no desvincula: muestra «Esto todavía no está disponible desde el celular.».
- `src/`: API, vinculación (secure-store), envoltorio del módulo nativo (`capture.ts`), catálogo de bancos.
- `modules/capture/`: módulo nativo en Kotlin (receptor de SMS, lector de notificaciones, envío con cola de WorkManager).
- `scripts/mock-api.mjs`: servidor de mentira en el puerto 4100 (código de vinculación `000000`). Sirve también tablero, pagos, aprobar, cuentas, celulares, sospechosos y `POST /api/v1/receipts` (cuerpo crudo; `POST /__receipt {"outcome":"DUPLICATE"}` fuerza el resultado, también `DUPLICATE_MAYBE`, y `{"outcome":null}` lo suelta; `GET /__receipts` lista tamaño y tipo de lo que llegó; `MOCK_RECEIPT_LIMIT=100000` baja el tope para probar el 413); `POST /__panel {"open":false}` simula que el API todavía no abre esas rutas al celular.
- `scripts/e2e-android.sh`: pruebas de punta a punta contra el servidor de mentira.

## Correr

Necesitas JDK 17 y el Android SDK (`JAVA_HOME`, `ANDROID_HOME`). Expo Go no sirve: hay código nativo.

```bash
cd mobile
npm install
cp .env.example .env          # sin .env la app usa el API de Railway; con este, el mock del emulador
npm run mock-api              # en otra terminal
npx expo prebuild -p android
npx expo run:android
```

APK para instalar a mano:

```bash
cd android && ./gradlew :app:assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

## Probar

Con el emulador arrancado y la app instalada, vinculada (`000000`) y con los dos permisos dados:

```bash
MOCK_EXTRA_PACKAGES=com.android.shell npm run mock-api
bash scripts/e2e-android.sh
```

`MOCK_EXTRA_PACKAGES` deja pasar las notificaciones de `adb shell cmd notification post` en un APK de release. Vincula la app con el servidor de mentira arrancado así.
