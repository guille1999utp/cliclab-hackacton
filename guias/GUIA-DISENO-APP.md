# Guía de diseño de la app Android · Nicolás

> Para Nicolás y su IA. Qué hace cada pantalla y sus textos están en [GUIA-APP §8](GUIA-APP.md#8-pantallas-y-textos); aquí está cómo se ve y cómo se mueve. Si una duda de diseño no está resuelta aquí, manda el panel (`web/app/globals.css`).

![Las tres pantallas](marca/pantallas.png)

Esa lámina es la meta. Muestra las medidas, los colores y los pesos reales; algunos textos están recortados para que quepan, los completos son los de GUIA-APP §8.

## 1. La idea en una frase

**Una moneda que cae en la ranura.** La app es tranquila y clara, y solo se enciende cuando entra plata. Por eso casi todo es papel hueso, tinta y tarjetas blancas, y el lima aparece en un solo lugar por pantalla.

La usa alguien de pie, en un local, con una mano y a veces con sol. Eso decide todo lo demás: letra grande, botones altos, una sola acción principal por pantalla y estados que se entienden sin leer dos veces.

## 2. Archivos listos para copiar

| Archivo en `guias/marca/` | Va a | Para qué |
| --- | --- | --- |
| `tema.ts` | `mobile/src/tema.ts` | Todos los colores, letras, medidas y tiempos |
| `icono.png` | `mobile/assets/` | Ícono de la app |
| `icono-adaptable.png`, `icono-monocromo.png` | `mobile/assets/` | Ícono adaptable y con tema de Android |
| `icono-notificacion.png` | `mobile/assets/` | Solo si la app llega a mostrar una notificación propia |
| `arranque.png` | `mobile/assets/` | Pantalla de arranque |
| `fondo-marca.jpg` | `mobile/assets/` | Fondo de `/vincular` |
| `fondo-suave.jpg` | `mobile/assets/` | Fondo de `/permisos` |
| `logo.svg` | donde se use | El logo dentro de las pantallas |

`pantallas.png` es solo de referencia, no va en la app.

Instalar, dentro de `mobile/`:

```bash
npx expo install expo-font expo-splash-screen react-native-svg react-native-reanimated react-native-worklets react-native-safe-area-context expo-haptics @expo-google-fonts/bricolage-grotesque @expo-google-fonts/geist
```

```bash
npm i @hugeicons/react-native @hugeicons/core-free-icons
```

En `app.json`:

```json
{
  "expo": {
    "userInterfaceStyle": "light",
    "icon": "./assets/icono.png",
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/icono-adaptable.png",
        "monochromeImage": "./assets/icono-monocromo.png",
        "backgroundColor": "#4F3DD6"
      }
    },
    "plugins": [
      ["expo-splash-screen", { "image": "./assets/arranque.png", "imageWidth": 96, "backgroundColor": "#F3EFEB" }]
    ]
  }
}
```

Solo modo claro. El modo oscuro no entra hoy.

## 3. Color

| Nombre | Hex | Dónde |
| --- | --- | --- |
| `paper` | `#F3EFEB` | Fondo de toda la app |
| `card` | `#FFFFFF` | Tarjetas y campos |
| `sand` | `#EAE3DC` | Botón secundario, fila presionada, esqueletos |
| `line` | `#E2DBD3` | Separadores y borde del campo |
| `ink` | `#1E1E1E` | Textos y botón principal |
| `inkSoft` | `#625E66` | Textos secundarios |
| `inkFaint` | `#8A8590` | Solo el texto de ejemplo dentro de un campo |
| `indigo` | `#4F3DD6` | Logo, borde del campo activo, enlaces |
| `lime` | `#E0FF98` | El acento |
| `violet` `lilac` `peach` `sky` | `#9C93E8` `#BFB8FF` `#FFDDC4` `#D1F3F5` | Detalles de apoyo. Los fondos degradados ya vienen hechos, en tonos más claros |
| `danger` | `#BE123C` | Desvincular y errores de un campo |

**Estados** (los mismos del panel y del bot):

| Estado | Fondo | Texto | Cuándo |
| --- | --- | --- | --- |
| `ok` | `#D1FAE5` | `#064E3B` | Activo, Enviado, Verificado |
| `espera` | `#FEF3C7` | `#78350F` | En cola, Esperando al banco, franja de aviso |
| `mal` | `#FFE4E6` | `#881337` | Rechazado |
| `neutro` | `#E4E4E7` | `#27272A` | Apagado, No encontrado |

Reglas:

1. **El lima va una vez por pantalla.** En `/inicio` es la tarjeta del último aviso. En `/permisos`, los íconos sobre tinta. Sobre lima, el texto siempre es `ink`; nunca pongas letra lima sobre fondo claro.
2. **Verde, ámbar, rojo y gris son solo para estados.** Nunca para decorar ni para un botón.
3. **El botón principal es tinta**, no violeta.
4. **Un estado nunca depende solo del color:** siempre lleva ícono y palabra.
5. Estas parejas cumplen el contraste de 4,5 a 1 o más. Si inventas otra, mídela.

## 4. Tipografía

- **Bricolage Grotesque 700** para títulos y montos grandes. Va apretada (`letterSpacing` negativo).
- **Geist** 400, 500 y 600 para todo lo demás, incluidos los montos y horas de una lista.

| Estilo | Letra | Tamaño / alto | Uso |
| --- | --- | --- | --- |
| `portada` | Bricolage 700 | 40 / 42 | Título de `/vincular`; baja a 36 / 38 en pantallas de menos de 380 dp |
| `titulo` | Bricolage 700 | 30 / 34 | Título de `/permisos`, nombre del negocio |
| `seccion` | Bricolage 700 | 20 / 25 | Título de tarjeta o de lista |
| `monto` | Bricolage 700 | 44 / 48 | El último aviso |
| `cuerpo` | Geist 400 | 16 / 24 | Párrafos |
| `boton` | Geist 600 | 16 / 20 | Botones |
| `cifra` | Geist 600 | 16 / 22 | Montos en filas |
| `detalle` | Geist 400 | 14 / 20 | Hora, ayudas |
| `insignia` | Geist 500 | 13 / 16 | Insignias. Nada más pequeño que esto |

Cargar las fuentes en `app/_layout.tsx`, con la pantalla de arranque puesta hasta que estén:

```tsx
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque";
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from "@expo-google-fonts/geist";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";

SplashScreen.preventAutoHideAsync();

const [listas, error] = useFonts({ BricolageGrotesque_700Bold, Geist_400Regular, Geist_500Medium, Geist_600SemiBold });
useEffect(() => {
  if (listas || error) SplashScreen.hideAsync();
}, [listas, error]);
if (!listas && !error) return null;
```

Dos trampas de Android:

- El peso lo da el archivo de la fuente. Si además pones `fontWeight`, Android engorda la letra o la cambia por otra.
- `fontVariant: undefined` puede cerrar la app. O le pasas la lista o no pones la propiedad.

Deja que la letra crezca con el ajuste del sistema (`allowFontScaling` encendido), con `maxFontSizeMultiplier={1.3}` en títulos, montos y botones.

## 5. Medidas y formas

- Margen lateral de la pantalla: **20**. Entre tarjetas: **12** o **14**. Dentro de una tarjeta: **20**.
- Esquinas: campo y botón **16**, tarjeta y hoja **28**, cuadro de ícono **14**, insignia redonda. No uses otras.
- Todo lo que se toca mide mínimo **48** de alto. El botón principal mide **56**.
- Las tarjetas van planas. Solo flota una por pantalla, si hace falta, con `sombra.flotante`. Nunca una sombra negra.
- No metas una tarjeta dentro de otra. Para separar filas, una línea `line` de 1 px.
- Respeta las zonas seguras de arriba y de abajo con `useSafeAreaInsets()`: la app dibuja detrás de las barras del sistema.
- El contenido siempre va en un `ScrollView` con `contentContainerStyle={{ flexGrow: 1 }}`. Con letra grande no cabe, y el botón principal no se puede perder.

## 6. Íconos

Hugeicons, trazo redondo, **24** de tamaño y **1.5** de grosor; dentro de una insignia, **16** y **2**. Sin emojis y sin mezclar otra librería.

```tsx
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Notification03Icon } from "@hugeicons/core-free-icons";

<HugeiconsIcon icon={Notification03Icon} size={24} color={color.lime} strokeWidth={1.5} />
```

| Para | Ícono |
| --- | --- |
| Notificaciones de tus bancos | `Notification03Icon` |
| Mensajes de texto | `Message01Icon` |
| Que el celular no la duerma | `BatteryCharging01Icon` |
| Activo, Enviado, Verificado | `CheckmarkCircle02Icon` |
| En cola, Esperando al banco | `Clock01Icon` |
| Rechazado, franja de aviso | `AlertCircleIcon` |
| Apagado | `CancelCircleIcon` |
| No encontrado | `HelpCircleIcon` |
| Abrir panel | `LinkSquare02Icon` |
| Probar conexión | `SentIcon` |
| Sin internet | `WifiDisconnected01Icon` |
| Desvincular | `Unlink01Icon` |

El cuadro de ícono de una tarjeta mide 44 por 44, fondo `ink`, esquina 14 e ícono `lime`.

## 7. Piezas

Haz estas en `mobile/src/ui/` y arma las tres pantallas solo con ellas.

**Botón.** Alto 56 (48 dentro de una tarjeta), esquina 16, texto de una a tres palabras en una línea.

| Tipo | Fondo | Texto | Uso |
| --- | --- | --- | --- |
| Principal | `ink` | `paper` | Uno por pantalla |
| Secundario | `sand` | `ink` | Probar conexión, Ahora no |
| Peligro | transparente | `danger` | Desvincular, al final de la pantalla |

Presionado: se encoge a 0,97 en 120 ms. Apagado: opacidad 0,45 y sin toque. Cargando: un indicador pequeño en lugar del texto, sin que el botón cambie de ancho.

**Código de 6 dígitos.** Un solo `TextInput` invisible encima de seis cajas dibujadas: así funcionan pegar y borrar. Cada caja mide 60 de alto, es blanca, esquina 16 y borde `line` de 1,5; la activa lleva borde `indigo` de 2. Con error, las seis pasan a borde `danger` y el mensaje sale debajo.

**Tarjeta de permiso.** Cuadro de ícono y título en la misma fila, explicación en `detalle`, y abajo la insignia **Activo** o el botón. Nunca las dos.

**Insignia.** Alto 28, redonda, ícono de 16 y una o dos palabras.

**Fila de actividad.** A la izquierda banco y hora; a la derecha monto y resultado. 64 de alto y sin flecha, porque no abre nada.

**Franja de aviso.** Fondo `espera.bg`, esquina 16, ícono y una frase. Arriba de las filas de estado.

**Hoja.** Para la divulgación del permiso de SMS y para confirmar que se desvincula. Sube desde abajo, esquinas superiores de 28, agarradera de 36 por 4 en `line`, fondo oscuro `rgba(30, 30, 30, 0.45)`. Cierra deslizando, tocando afuera y con el botón atrás de Android.

**Mensaje corto (toast).** Pastilla `ink` con texto `paper` e ícono `lime`, arriba y debajo de la barra de estado. Dura 3 segundos.

**Cargando y vacío.** Mientras carga `/inicio`, bloques `sand` con la misma forma de lo que viene, pulsando suave; nada de ruedita en el centro. Sin avisos, la misma tarjeta del último aviso pero blanca, con el texto de GUIA-APP §8.3.

## 8. Pantalla por pantalla

**`/vincular`.** `fondo-marca.jpg` cubre toda la pantalla. El texto va sobre la parte clara de arriba; la ayuda del código va en una caja `paper`. El degradado es suave a propósito: no lo subas de color. Al abrir se enfoca el campo, y el botón queda visible encima del teclado.

**`/permisos`.** `fondo-suave.jpg` detrás, tarjetas blancas encima. Va primero la de notificaciones. Cuando un permiso se activa, la tarjeta cambia el botón por la insignia **Activo** ahí mismo, sin reordenarse. **Seguir** queda fijo abajo.

**`/inicio`.** Fondo `paper` liso, sin degradado: es la pantalla de todos los días. El orden es nombre del negocio, tarjeta lima del último aviso, franja de aviso si los dos permisos están apagados, estado, botones, actividad y al final desvincular.

## 9. Movimiento

Curva única: `Easing.bezier(0.16, 1, 0.3, 1)`. Solo se animan `opacity` y `transform`.

| Momento | Qué pasa | Tiempo |
| --- | --- | --- |
| Abre la app | La moneda del logo cae en la ranura, una vez | 900 ms |
| Entra una pantalla | Cada bloque sube 18 y aparece, uno tras otro | 450 ms, 60 entre bloques |
| Se activa un permiso | El botón se desvanece y entra la insignia, con vibración suave | 220 ms |
| **Llega un pago** | La tarjeta lima crece de 0,96 a 1, la fila nueva entra con destello lima y vibra | 450 ms |
| Código malo | Las cajas se mueven 6 a cada lado, dos veces | 280 ms |

```tsx
import Animated, { Easing, FadeInDown, ReduceMotion } from "react-native-reanimated";

const entra = (i: number) =>
  FadeInDown.duration(tiempo.entrada).delay(i * tiempo.escalon).easing(Easing.bezier(...curva)).reduceMotion(ReduceMotion.System);

<Animated.View entering={entra(0)}>…</Animated.View>
```

El panel también desenfoca al cambiar de paso. En la app no lo hagas: en un Android barato se traba. Si la persona tiene las animaciones apagadas en el sistema, todo aparece quieto.

Nada se mueve en bucle, salvo los esqueletos mientras carga.

## 10. Cómo hablan los textos

Tuteo, frases cortas y palabras de la calle: «plata», «celular», «mensaje de texto». Sin «error 500», sin «token», sin «sincronizar». Un error dice qué pasó y qué hacer. Los textos finales están en GUIA-APP §8; cópialos tal cual.

## 11. Para pegarle a tu IA

```text
Lee guias/GUIA-APP.md y guias/GUIA-DISENO-APP.md completos y mira guias/marca/pantallas.png.
Copia guias/marca/tema.ts a mobile/src/tema.ts y los archivos de guias/marca a mobile/assets según la tabla de la sección 2.
Haz primero las piezas de la sección 7 en mobile/src/ui y después /vincular, /permisos e /inicio usando solo esas piezas.
Ningún color, tamaño de letra ni esquina va escrito en una pantalla: todo sale de tema.ts.
Los textos son los de GUIA-APP §8, sin cambiarlos.
Al terminar, revisa la sección 12 en un celular real y dime qué no cumple.
```

## 12. Antes de dar una pantalla por lista

- [ ] Se parece a `pantallas.png` puesta al lado.
- [ ] Hay un solo botón principal y un solo lugar con lima.
- [ ] Todo lo que se toca mide 48 o más y responde al dedo.
- [ ] Cada estado tiene ícono y palabra, no solo color.
- [ ] Con la letra del sistema al máximo no se corta nada y el botón se alcanza.
- [ ] El teclado no tapa el campo ni el botón.
- [ ] Nada queda debajo de la barra de estado ni de la de gestos.
- [ ] Se ve bien en un celular angosto, de 360 de ancho.
- [ ] TalkBack lee los botones de ícono (`accessibilityLabel`) y el estado de cada permiso.
