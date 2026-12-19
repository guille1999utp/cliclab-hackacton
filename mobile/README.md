# App Android (Nicolás)

Convierte el celular del negocio en un sensor: lee las notificaciones de las apps de los bancos y los SMS, filtra en el teléfono y manda solo los avisos de banco al API. Guía completa: [`guias/GUIA-APP.md`](../guias/GUIA-APP.md). Diseño: [`guias/GUIA-DISENO-APP.md`](../guias/GUIA-DISENO-APP.md).

## Qué hay

- `app/`: pantallas (`/vincular`, `/permisos`, `/inicio`) con expo-router.
- `src/`: API, vinculación (secure-store), envoltorio del módulo nativo (`capture.ts`), catálogo de bancos.
- `modules/capture/`: módulo nativo en Kotlin (receptor de SMS, lector de notificaciones, envío con cola de WorkManager).
- `scripts/mock-api.mjs`: servidor de mentira en el puerto 4100 (código de vinculación `000000`).
- `scripts/e2e-android.sh`: pruebas de punta a punta contra el servidor de mentira.

## Correr

Necesitas JDK 17 y el Android SDK (`JAVA_HOME`, `ANDROID_HOME`). Expo Go no sirve: hay código nativo.

```bash
cd mobile
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://10.0.2.2:4100 (emulador)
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
