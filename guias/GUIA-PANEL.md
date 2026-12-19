# Guía del panel · Kevin

> Para Kevin y su IA. Kevin lleva también el API (`GUIA-API.md`), que va primero; el panel se construye en paralelo con datos de mentira y se recorta si hace falta (§8). Antes lee `PLAN.md` entero: el contrato de la API (§7) es lo único que el panel consume, y los estados con sus etiquetas y colores (§8) son los mismos que usa el bot. Esta guía dice qué pantallas hay, en qué URL, qué muestra cada una, de dónde sale cada dato y qué hace cada botón.

## 1. Tu frente en una frase

El dueño entra con su correo y un código, deja su negocio listo en una pantalla y desde ahí ve, en vivo, qué plata entró hoy, cada pago con su veredicto y su foto, los intentos sospechosos y lo que mandó el banco.

## 2. Reglas que no se negocian

1. **El panel no calcula plata.** Totales, conteos y agrupaciones vienen del API ya hechos. El panel solo formatea.
2. **Nada de spinners de página.** Mientras carga, un esqueleto con la misma forma de lo que va a aparecer (las mismas tarjetas, las mismas filas). Un spinner solo cabe dentro de un botón que está guardando.
3. **Montos** como `$45.000` y `$146.357,19`: `Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 2, minimumFractionDigits: 0 })`.
4. **Fechas** en hora de Bogotá siempre (`timeZone: "America/Bogota"`): `19 dic, 3:42 p. m.`; con año solo si no es el actual. Para hoy, `hace 3 min` hasta una hora, después la hora.
5. **Filtros en la URL** (`?estado=&q=&desde=&hasta=&pagina=&detalle=`): se pueden compartir, recargar y volver atrás.
6. **Textos en español** y con las mismas palabras del bot: Verificado, Esperando al banco, Sin comprobante, No encontrado, Duplicado, Otra cuenta.
7. **Todo vacío tiene su estado vacío** con una frase y una acción (nunca una tabla en blanco).
8. **Móvil primero:** el dueño lo va a mirar en el celular, detrás del mostrador.

## 3. Stack

- Next.js 16 (App Router), TypeScript, Tailwind 4, componentes propios en `web/components/ui` (el `Modal` sobre Base UI crece desde el botón que lo abre en escritorio y es hoja inferior en el celular), **Hugeicons** para íconos, **Motion** para animaciones. La gráfica es CSS, sin librería.
- **TanStack Query** para todo lo que viene del API. `refetchInterval` le da el «en vivo» sin sockets:
  - tablero y lista de pagos: 5 s;
  - el resto: 30 s;
  - todo se vuelve a pedir al volver a la pestaña (`refetchOnWindowFocus`).
- Cliente de Better Auth (`better-auth/react`) con `baseURL` = el origen del panel.
- `next.config.ts` con el rewrite que hace que todo sea mismo origen:
  ```
  /api/:path*  →  ${API_URL}/api/:path*
  ```
  Esto cubre `/api/auth/*` (login) y `/api/v1/*` (datos). Nunca llames al API por su dominio desde el navegador.

### Carpetas

```
web/
  app/
    page.tsx                      presentación
    entrar/page.tsx               correo → código de 6 dígitos
    bienvenida/page.tsx           onboarding
    ayuda/comprobante/page.tsx    pública: cómo mandar el comprobante
    (panel)/layout.tsx            barra lateral + guarda de sesión
    (panel)/inicio/page.tsx
    (panel)/pagos/page.tsx
    (panel)/sospechosos/page.tsx
    (panel)/avisos/page.tsx
    (panel)/ajustes/page.tsx
    (panel)/laboratorio/page.tsx  solo con NEXT_PUBLIC_DEV_TOOLS=true
  components/ui/       botón, campo, pestañas, insignias, código, bancos, modal/
  components/panel/    el marco y una vista por pantalla
  components/publico/  portada, login y registro
  components/fx/       degradado con grano y textos con desenfoque
  components/brand/    logo
  lib/                 api.ts  queries.ts  types.ts  format.ts  auth-client.ts  config.ts
```

### Ver el panel con datos

Registra un negocio y, dentro de `api/`, corre `npx tsx scripts/sembrar-demo.ts tu@correo.com`. Llena un negocio vacío con un día de ventas inventado. Para avisos sueltos está `/laboratorio`.

## 4. Mapa de pantallas

| URL | Quién entra | Qué es | Endpoints |
| --- | --- | --- | --- |
| `/` | cualquiera | Presentación corta + botón **Entrar** | — |
| `/entrar` | sin sesión | Correo → código de 6 dígitos (entrar y registrarse es lo mismo) | Better Auth `emailOTP` |
| `/bienvenida` | con sesión, sin negocio | Onboarding de una pantalla | `GET /banks`, `POST /onboarding` |
| `/inicio` | con negocio | Tablero del día | `GET /dashboard`, `GET /me` |
| `/pagos` | con negocio | Lista de pagos + detalle (`?detalle=`) | `GET /payments`, `GET /payments/:id`, `POST /payments/:id/approve` |
| `/sospechosos` | con negocio | Intentos sospechosos | `GET /suspicious`, `POST /suspicious/:id/resolve` |
| `/avisos` | con negocio | Lo que mandó el banco | `GET /notices`, `POST /gmail/sync` |
| `/ajustes` | con negocio | Negocio, Gmail, celulares Android, cuentas y WhatsApp autorizados | `GET/PATCH /business`, `/devices`, `/accounts`, `/members` |
| `/ayuda/comprobante` | pública | Cómo mandar un buen comprobante (el bot la enlaza) | — |
| `/laboratorio` | con negocio y dev tools | Simular avisos para la demo | `POST /dev/notice` |

**Guardas de sesión** en `(panel)/layout.tsx` con `GET /me`:
- `401` → `/entrar`.
- `business: null` → `/bienvenida`.
- `/bienvenida` con negocio → `/inicio`.
- `/` con sesión → `/inicio`.

## 5. Pantalla por pantalla

### 5.1 `/` y `/entrar`

- Título: **«¿Sí entró la plata?»**. Debajo: «Tus clientes te muestran el comprobante; nosotros le preguntamos al banco. Sabes en segundos si puedes entregar.»
- Tres pasos con ícono: «Tu cajero manda la foto por WhatsApp» · «Leemos el comprobante y el correo del banco» · «Te decimos si entró».
- Botón **Entrar** → `/entrar`.
- `/entrar`, paso 1: correo → `authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" })`.
- Paso 2: 6 casillas (se envían solas al completar, aceptan pegar y el autollenado del celular) → `authClient.signIn.emailOtp({ email, otp })` → `/inicio`. «Enviar otro código» se habilita a los 30 s.
- Errores: «Ese código no es. Revísalo.» · «El código venció. Pide otro.» · «Demasiados intentos. Espera un minuto.»

### 5.2 `/bienvenida` Onboarding

Un paso a la vez, a pantalla completa, con transición de desenfoque entre pasos. Los datos son estos, en este orden, y al final un paso opcional **Conecta tu Gmail** (`authClient.linkSocial`) con «Lo hago después»:

| Campo | Tipo | Validación |
| --- | --- | --- |
| ¿Cómo te llamas? | texto | obligatorio |
| ¿Cómo se llama tu negocio? | texto | obligatorio; 2–60 caracteres |
| ¿Qué WhatsApp vas a usar para mandar comprobantes? | teléfono con selector de país, Colombia puesta | celular válido en su país |
| ¿Dónde recibes los pagos? (opcional) | chips de bancos de `GET /banks` + «últimos 4 dígitos» opcional por cada uno | |

- Botón **Empezar** → `POST /onboarding`. Mientras guarda: spinner **dentro** del botón y botón deshabilitado.
- `409 PHONE_TAKEN` → error bajo el campo: «Ese número ya está en otro negocio».
- Al terminar → `/inicio` con un aviso: «Listo. Escríbele «hola» al bot desde tu WhatsApp para probar.» y el número del bot con botón **Abrir WhatsApp** (`ui/open-bot.tsx`: en celular abre el chat; en computador muestra un QR para abrirlo desde el celular).

### 5.3 `/inicio` Tablero

Datos: `GET /dashboard?date=<hoy>` cada 5 s.

**Arriba:**
- Arriba, en el encabezado, «Hola, {nombre}» en lugar de «Inicio»; debajo, el nombre del negocio y la fecha de hoy.
- Cuadrícula de tarjetas (`dashboard-cards.tsx`): lo de hoy contra ayer, qué revisar, comprobantes confirmados, dona de bancos, quién más paga, 14 días, hoy por hora y mapa de horas. Los datos de varios días salen de `GET /dashboard/insights`.
- Píldora del estado de Gmail:
  - verde «Gmail conectado · revisado hace 20 s» (`gmail.lastSyncAt`);
  - roja «Gmail desconectado», con botón **Reconectar** que vuelve a abrir el permiso de Gmail (`linkSocial`).
- Al lado, píldora del celular (`phones`):
  - verde «Celular conectado · último aviso hace 2 min» si `count > 0`;
  - gris «Sin celular conectado», con enlace a `/ajustes#celulares`.

**Cuatro tarjetas de KPI** (2×2 en móvil, 4 en fila en escritorio):

| Tarjeta | Valor | Abajo | Clic |
| --- | --- | --- | --- |
| Entró hoy | `totals.entered` en grande (verificados y sin comprobante) | «{n} pagos que sí entraron» | `/pagos` de hoy |
| Esperando al banco | `kpis.pending` | «Comprobantes sin aviso todavía» | `/pagos?estado=PENDING` |
| Sin comprobante | `kpis.unconfirmed` | «El banco avisó; nadie mandó la foto» | `/pagos?estado=UNCONFIRMED` |
| Ojo con estos | `kpis.suspicious` en rojo si es > 0 | «Duplicados y no encontrados» | `/sospechosos` |

Los números cambian con una animación corta de conteo cuando sube el valor.

**Gráfica «Hoy por hora»:** barras apiladas por hora de `byHour`; verde = verificado, ámbar = esperando. Eje X de 6 a. m. a 10 p. m. Tooltip con los dos montos.

**«Lo último que entró»:** los 10 de `recent`. Cada fila: hora, cliente (o «Sin nombre»), monto, insignia de estado. Clic → `/pagos?detalle=<id>`. Cuando llega un pago nuevo, la fila aparece arriba con un resaltado de un segundo: **ese es el momento de la demo**.

**Estado vacío** (ningún pago hoy): «Todavía no hay pagos hoy. Cuando tu cajero mande el primer comprobante al bot, aparece aquí.» + botón **Abrir WhatsApp**.

### 5.4 `/pagos` Lista y detalle

Datos: `GET /payments?…` con los filtros de la URL, cada 5 s.

**Filtros** (todos en la URL, se comparten con el enlace):
- **En el celular** solo se ven el buscador (blanco, sin borde) y, al lado, el botón de filtros. Abre una **pantalla completa** con estado, fechas, monto mínimo y máximo, y banco (varios a la vez). Abajo, «Limpiar» y «Ver N pagos», con la cuenta en vivo. Lo puesto queda como etiquetas que se quitan con un toque.
- **En pantallas grandes** siguen a la vista los estados y las fechas, y el mismo botón agrega monto y banco.
- Pestañas de estado: Todos · Verificados · Esperando al banco · Sin comprobante · No encontrados.
- Buscador `q`: «Nombre, referencia o monto».
- Rango de días: Hoy · Ayer · 7 días · Personalizado.

**Resumen del filtro** (de `totals`): «{count} pagos · {amount}» y una barra fina dividida por estado.

**Tabla** (en móvil, tarjetas apiladas):

| Columna | Dato |
| --- | --- |
| Hora | `occurredAt` |
| Cliente | `payerName` o «Sin nombre» en gris |
| Valor | `amount`, alineado a la derecha, cifras tabulares |
| Banco | `bankLabel` con el punto de color del banco (`color` de `GET /banks`) |
| Mandó | `reportedByName` o «Solo el banco» si el origen es `BANK` |
| Estado | insignia |
| | ícono de imagen si tiene comprobante |

Paginación de 12. Clic en una fila → agrega `?detalle=<id>` a la URL y abre el detalle.

**Subir comprobante** (botón flotante, `POST /receipts`): se lee con el mismo camino del bot y dice si cruza, si todavía no, si está repetido, si fue a otra cuenta o si no es un comprobante.
- **Celular:** hoja con «Tomar una foto», «Elegir de mis fotos» y «Subir un archivo».
- **Computador:** el clic abre los archivos. Al arrastrar uno, toda la pantalla se activa: el comprobante sigue el cursor y, al soltarlo, entra por la ranura del logo. También se puede pegar.
- Acepta imágenes y PDF. Del PDF se lee la primera página, convertida a imagen en el navegador.

**Ayudas:** «Ver estados» explica cada estado y «Cómo funciona» es una guía paso a paso de cada módulo. **Sonido de pagos** dice en voz alta cada pago que entra; se escogen voz, velocidad, volumen y qué dice.

**Detalle** (panel a la derecha; en el celular, pantalla completa). Datos: `GET /payments/:id`.
- **Encabezado** con el color del estado en degradado suave, el monto grande y la insignia.
- **Datos del pago:** cliente, fecha y hora, banco, referencia (con botón copiar), cuenta destino.
- **Cómo llegó:** «Comprobante por WhatsApp de {reportedByName} a las {hora}», «Comprobante subido desde el panel por {reportedByName} a las {hora}» o «Aviso del banco por {correo · notificación de la app del banco · SMS} a las {hora}» (según `channel`: `EMAIL`, `PUSH`, `SMS`).
- **Quién lo confirmó** (línea de tiempo vertical):
  1. «Comprobante recibido», con hora.
  2. «Aviso del banco», con hora y el extracto del correo (`notices[].excerpt`).
  3. «Verificado», con hora, o «Esperando al banco», o «No encontrado a las {hora}».
- **Comprobante:** la imagen desde `receiptUrl` (`<img>` con esqueleto mientras carga; clic para verla grande). Si no hay: «Este pago no tiene comprobante. El banco lo avisó, pero nadie mandó la foto.»
- **Intentos relacionados** (`suspicious`): si alguien quiso usar este comprobante otra vez, aparece aquí con la hora y el número que lo mandó.
- **Acción:** si el estado es `PENDING` o `NOT_FOUND`, botón **Aprobar a mano** → diálogo «¿Confirmas que la plata sí entró? Revisa primero en la app de tu banco.» → `POST /payments/:id/approve` → toast «Pago aprobado».
- Cerrar el detalle quita `?detalle=` de la URL.
- **`?detalle=` tiene que funcionar entrando directo desde el enlace**: es lo que abre el botón **Ver detalle** del bot.

### 5.5 `/sospechosos`

Datos: `GET /suspicious?status=OPEN` por defecto.

**Tres tarjetas** de `totals`: Intentos abiertos · Duplicados · Plata en duda (`totals.amount`).

**Lista** de tarjetas. Cada una lleva:
- Insignia del tipo, en rojo:
  - Duplicado;
  - No encontrado (gris);
  - Otra cuenta;
  - Posible edición, si algún día lo emitimos.
- `reason` como frase principal.
- Monto, cliente, banco y la hora del intento.
- Quién lo mandó (`reportedByName` · teléfono enmascarado `300 *** 4567`).
- En duplicados: «Original: {monto} del {fecha}», con enlace a `/pagos?detalle=<originalPaymentId>`.
- La miniatura del comprobante, si hay.

**Acciones:**
- **Era legítimo** → `resolve` con `RESOLVED`.
- **Descartar** → `resolve` con `DISMISSED`.
- Las dos con nota opcional y toast.

Pestañas: Abiertos · Resueltos.

**Estado vacío:** «Nada raro por ahora. Si alguien manda un comprobante repetido o que el banco no reporta, aparece aquí.»

### 5.6 `/avisos`

Para que el jurado vea que de verdad leemos los avisos del banco: correos, notificaciones y SMS.

- Botón **Revisar ahora** → `POST /gmail/sync` (spinner en el botón; toast «Listo, revisamos tu correo»).
- Lista `GET /notices`, con dos pestañas:
  - **Pagos recibidos:** `isIncome = true`. Cada fila: banco, monto, pagador, por dónde llegó (ícono de correo, de notificación o de SMS), hora del pago, hora en que llegó el aviso, y una insignia «Cruzado con un pago» (enlace al pago) o «Sin comprobante todavía».
  - **Descartados:** `IGNORED`. Cada fila con la razón en palabras:
    - `STATEMENT_OR_BILL` → «Extracto o cobro»;
    - `OUTGOING` → «Plata que salió»;
    - `SECURITY_OR_CODE` → «Código de seguridad»;
    - `MARKETING` → «Publicidad».

  Muestra que la IA no confunde un extracto con un ingreso.
- **Estado vacío:** «Todavía no nos llega ningún aviso de tu banco. Haz una transferencia pequeña a tu cuenta y vuelve en un minuto.»

### 5.7 `/ajustes`

Cinco secciones en una página:

1. **Negocio:** nombre y titular de las cuentas → `PATCH /business`.
2. **Correo del banco:** el Gmail conectado, cuándo se revisó por última vez y **Reconectar**. Debajo, la lista de bancos que leemos (de `GET /banks`, los de prioridad 1 y 2) con su color.
3. **Celulares Android** (`id="celulares"`): el celular donde le llegan al negocio las notificaciones y los SMS del banco.
   - Texto de ayuda: «Instala la app en el celular donde te llegan los avisos de Nequi, Daviplata o tu banco. Así confirmamos los pagos en segundos, aunque no lleguen por correo.»
   - Lista de `GET /devices`: nombre del celular, «Último aviso hace 3 min» (`lastEventAt`) o «Todavía sin avisos», «Probado hace 1 min» si hay `lastTestAt`, y botón **Desvincular** (confirmación: «Este celular deja de mandarnos los avisos de tu banco.») → `DELETE /devices/:id`.
   - Botón **Conectar un celular** → `POST /devices/pairing-code` y un diálogo:
     - el código en grande, con los dígitos separados: `482 913`;
     - cuenta regresiva «Vence en 9:58»; al vencer, botón **Pedir otro código**;
     - pasos: «1. Instala la app en el celular (te la pasamos por WhatsApp). 2. Ábrela y escribe este código. 3. Dale los dos permisos que pide.»
     - mientras está abierto, `GET /devices` cada 3 s; cuando aparece uno nuevo, el diálogo cambia a «✅ Listo: {nombre} quedó conectado.» y se cierra solo a los 2 s.
   - **Estado vacío:** «Ningún celular conectado. Sin celular solo vemos los pagos que tu banco avisa por correo.»
4. **Dónde recibes:** cuentas (`GET/POST/DELETE /accounts`): banco + últimos 4 dígitos + etiqueta. Texto de ayuda: «Si agregas tus cuentas, avisamos cuando un comprobante sea de una transferencia a otra cuenta.»
5. **WhatsApp autorizados:** `GET /members`.
   - Cada fila: nombre, número enmascarado, rol (Dueño / Cajero) y un interruptor de activo.
   - **Agregar cajero** abre un diálogo con nombre y WhatsApp → `POST /members`.
   - Texto de ayuda: «Solo estos números pueden mandarle comprobantes al bot.»
   - Al final, el número del bot y el botón **Abrir WhatsApp**.

### 5.8 `/ayuda/comprobante` (pública)

La enlaza el bot con el botón **Ver ejemplo**. Corta, para el celular del cajero:
- Una captura de ejemplo, inventada y anonimizada, con flechas a: monto, fecha y hora, número de comprobante, visto verde.
- ✅ Sí: captura de pantalla, o foto de frente con el comprobante completo.
- ❌ No: la pantalla de antes de confirmar, fotos movidas o de lejos, archivos adjuntos como documento, GIF.

### 5.9 `/laboratorio` (solo demo)

Visible solo con `NEXT_PUBLIC_DEV_TOOLS=true`. Un formulario de monto + nombre + banco → **Simular aviso del banco** → `POST /dev/notice`. Muestra la respuesta: «Cruzó con el pago de las 3:42 p. m.» o «Creó un pago sin comprobante». Es el plan B de la demo si el correo del banco se demora.

### 5.10 `/asistente`

Conversaciones a la izquierda y chat a la derecha; en el celular, las conversaciones abren en un panel. Cada respuesta puede traer tarjeta de resumen, gráfica, hoja con descarga a Excel, lista de pagos o tarjeta de confirmación. Se le puede arrastrar o adjuntar un comprobante. Código en `components/asistente/`.

Preguntas para probarlo: «¿cuánto vendí la semana pasada y por qué?», «¿qué día vendo más?», «¿cuántos no han entrado hoy?», «confirma a mano los de hoy que no han entrado», «registra 20 mil en efectivo de Marta», «hazme un Excel con ventas por cliente de este mes».

## 6. Componentes compartidos

- `StatusBadge({ status, origin })` mapea según `PLAN.md` §8:

  | Estado | Etiqueta | Color | Ícono |
  | --- | --- | --- | --- |
  | `VERIFIED` | Verificado | verde (`emerald`) | `CircleCheck` |
  | `PENDING` + `WHATSAPP` o `MANUAL` | Esperando al banco | ámbar (`amber`) | `Clock` |
  | `PENDING` + `BANK` | Sin comprobante | ámbar | `Landmark` |
  | `NOT_FOUND` | No encontrado | gris (`zinc`) | `CircleHelp` |
  | Intento `DUPLICATE` | Duplicado | rojo (`rose`) | `Copy` |
  | Intento `WRONG_DESTINATION` | Otra cuenta | rojo | `ArrowRightLeft` |

  Fondo suave + texto oscuro del mismo color.
- `Money({ value, size })` con cifras tabulares (`tabular-nums`).
- `KpiCard`, `EmptyState`, `PaymentRowSkeleton`, `KpiSkeleton`.
- `lib/format.ts`: `formatCop`, `formatBogota`, `timeAgo`, `maskPhone`.

## 7. Diseño

- Paleta: índigo `#4F3DD6`, lila `#BFB8FF`, lima `#E0FF98`, hueso `#F3EFEB` y tinta `#1E1E1E` (ver `web/app/globals.css`, única fuente). El degradado con grano (`components/fx/grainient`) va solo en `/`, `/entrar` y `/bienvenida`. Los colores de estado son los de la tabla y no se usan para nada más.
- Tipografía: Bricolage Grotesque en títulos y Geist en texto y cifras.
- Tarjetas blancas y planas sobre el hueso, sin borde.
- Los detalles abren en `ui/modal`: en computador nacen del botón que los abrió y en celular suben como hoja. En celular la navegación va abajo.
- Modo oscuro: solo si sobra tiempo.
- Revisa cada pantalla a 375 px de ancho antes de dar por terminada una tarea.

## 8. Cronograma (Kevin lleva API y panel)

El API manda: el bot y la app dependen de él. El panel avanza en paralelo con datos sembrados, en otra sesión de tu IA, y tú lo revisas en los huecos.

| Hora | API (`GUIA-API.md` §11) | Panel |
| --- | --- | --- |
| 8:00–8:30 | Esqueleto, esquema, contratos | `create-next-app`, rewrite |
| 8:30–9:30 | Better Auth + Gmail, `/me`, `/onboarding` | `/` y `/bienvenida` contra el API real (el login es lo primero que se prueba) |
| 9:30–11:00 | `gmailSync`, IA de avisos | `/inicio` y `/pagos` con datos sembrados (la IA del panel trabaja sola) |
| 11:00–11:45 | Vinculación del celular e `/ingest/phone` | Tarjeta **Celulares Android** de `/ajustes` (Nicolás la necesita para vincular) |
| 11:45–13:30 | Cruce, barrido, endpoints del panel, primer despliegue | Revisar pantalla por pantalla con datos reales: `/inicio`, `/pagos?detalle=`, `/sospechosos` |
| 13:30 | **Demo completa** | |
| 13:30–15:00 | Arreglos | WhatsApp autorizados, `/avisos`, `/ayuda/comprobante`, pulir móvil |
| 15:00 | Congelado | Capturas para el README |

**Si no da el tiempo, se recorta en este orden** (lo primero que se va, primero):
1. `/laboratorio` (el plan B se hace con `curl` a `POST /dev/notice`).
2. Asistente en el panel.
3. Gráfica «Hoy por hora».
4. Pestaña «Descartados» de `/avisos`.
5. Filtros de fecha en `/pagos` (deja solo el de estado).

Lo que **no** se recorta, porque la demo depende de eso: entrar con el código, `/inicio` con la lista en vivo, el detalle `?detalle=` con la foto, `/sospechosos` y la tarjeta de celulares.

## 9. Pruebas a mano antes de las 3:00 p. m.

1. Entrar con un correo nuevo y su código → `/bienvenida` → `/inicio` sin pasos de más.
2. Mandar un comprobante al bot → aparece en `/inicio` en 5 s o menos, sin recargar.
3. Botón **Ver detalle** del bot en el celular → abre el detalle de ese pago (después de entrar).
4. Recargar `/pagos?estado=PENDING&detalle=…` → se ve igual.
5. Aprobar a mano un pago `NOT_FOUND` → pasa a Verificado y el bot escribe «Ya entró».
6. Todo a 375 px: nada se sale de la pantalla.
7. Con el API apagado: mensaje claro de «No pudimos cargar», no una pantalla en blanco.

## 10. Errores típicos

- **El código entra pero no queda sesión:** el panel llamó al API por su dominio y no por el rewrite, o `BETTER_AUTH_URL` no es el origen del panel.
- **La imagen del comprobante sale rota:** la pediste directo a Supabase. Siempre por `receiptUrl` del API.
- **El total no cuadra con la tabla:** sumaste en el panel la página visible. Usa `totals`.
- **Los pagos de anoche salen como de hoy:** formateaste sin `timeZone: "America/Bogota"`.
