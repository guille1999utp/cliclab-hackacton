import { APP_NAME } from "./config";

export const texts = {
  pair: {
    title: "Conecta este celular a tu negocio",
    body: "Así, cuando tu banco te avise un pago por notificación o por mensaje de texto, lo confirmamos en segundos.",
    codeLabel: "Código de 6 dígitos",
    submit: "Conectar",
    help: "¿Dónde está el código? En el panel: Ajustes → Celulares Android → Conectar un celular.",
    unpairedNotice: "Este celular se desvinculó desde el panel.",
    success: (business: string) => `Listo, quedaste conectado a ${business}.`,
  },
  errors: {
    invalidCode: "Ese código no sirve o ya venció. Pide uno nuevo en el panel.",
    rateLimited: "Demasiados intentos. Espera un minuto.",
    network: "No hay conexión. Revisa tus datos o el wifi y vuelve a intentar.",
    server: "Algo falló en el servidor. Intenta otra vez en un momento.",
  },
  server: {
    title: "Servidor",
    label: "Servidor",
    help: "La dirección del API. Se guarda en este celular.",
    save: "Guardar",
    cancel: "Cancelar",
    reset: "Usar el de fábrica",
    invalid: "Escribe una dirección que empiece por http:// o https://.",
    saved: "Servidor guardado.",
  },
  permissions: {
    title: "Dos permisos y listo",
    body: "Con estos permisos tu celular nos avisa apenas tu banco confirma un pago, aunque la app esté cerrada.",
    active: "Activo",
    notificationsTitle: "Notificaciones de tus bancos",
    notificationsBody:
      "Para leer los avisos que te mandan las apps de tus bancos, como Nequi, Daviplata o Bancolombia. Las demás notificaciones se descartan en tu celular.",
    notificationsOpen: "Abrir ajustes",
    notificationsRestricted: `¿El interruptor sale gris? Ve a Ajustes → Apps → ${APP_NAME} → ⋮ → Permitir configuración restringida, y vuelve aquí.`,
    smsTitle: "Mensajes de texto del banco",
    smsBody: "Algunos bancos avisan los pagos por SMS. Los revisamos aquí, en tu celular, y solo nos llegan los de tu banco.",
    smsOpen: "Dar permiso",
    smsDeniedTwice: `Actívalo en Ajustes → Apps → ${APP_NAME} → Permisos → SMS.`,
    smsOpenAppSettings: "Abrir ajustes de la app",
    disclosureDoTitle: "Qué hacemos:",
    disclosureDo:
      "Recibimos los SMS que lleguen desde ahora. Los filtramos aquí, en tu celular. Solo sale el mensaje si es de un banco. Solo para confirmar pagos.",
    disclosureDontTitle: "Lo que no hacemos:",
    disclosureDont: "No leemos tus mensajes anteriores. No mandamos mensajes en tu nombre. No leemos tus contactos.",
    disclosureContinue: "Continuar",
    disclosureLater: "Ahora no",
    keepAliveTitle: "Que el celular no la duerma",
    keepAliveBody: "Algunos celulares apagan las apps para ahorrar batería y ahí se pierden los avisos. Se arregla una sola vez.",
    batteryOpen: "Quitar ahorro de batería",
    batteryHelp: `Busca ${APP_NAME} y elige «Sin restricciones» o «No optimizar».`,
    autostartOpen: "Permitir inicio automático",
    autostartHelp: `Busca ${APP_NAME} y enciende «Inicio automático».`,
    keepAliveDone: "Ya lo hice",
    continue: "Seguir",
  },
  home: {
    statusTitle: "Estado",
    notifications: "Notificaciones de tus bancos",
    sms: "Mensajes de texto del banco",
    active: "Activo",
    off: "Apagado — ",
    activate: "Activar",
    bothOff: "Así no nos llega ningún aviso. Activa al menos uno.",
    lastNoticeTitle: "Último aviso que confirmamos",
    noNotice: "Todavía no nos llega ningún aviso desde este celular. Pídele a alguien que te pase $1.000 por Nequi.",
    activityTitle: "Actividad en este celular",
    noActivity: "Todavía no sale ningún aviso desde este celular.",
    resultSent: "Enviado",
    resultQueued: "En cola, sin señal",
    resultDropped: "Rechazado",
    testChannel: "Prueba",
    testConnection: "Probar conexión",
    testOk: "El panel ya ve este celular.",
    testQueued: "No hay conexión. Revisa tus datos o el wifi y vuelve a intentar.",
    testDropped: "El panel no aceptó la prueba. Revisa que este celular siga vinculado.",
    testFailed: "No pudimos mandar la prueba. Intenta otra vez.",
    openPanel: "Abrir panel",
    noPanelUrl: "No tenemos la dirección del panel todavía.",
    unpair: "Desvincular este celular",
    unpairQuestion: (business: string) =>
      `¿Desvincular? Este celular deja de mandar los avisos de tu banco a ${business}.`,
    unpairConfirm: "Desvincular",
    unpairCancel: "Cancelar",
    version: (version: string) => `Versión ${version}`,
  },
  dev: {
    title: "Menú de desarrollo",
    simulateNequi: "Simular notificación de Nequi",
    simulateSent: "Listo, mandamos la notificación de prueba de Nequi.",
    showServer: "Ver servidor actual",
    changeServer: "Cambiar servidor",
    close: "Cerrar",
  },
  panel: {
    hello: "Hola",
    todayIn: "Hoy entró",
    todaySplit: (verified: string, unconfirmed: string) => `${verified} verificado · ${unconfirmed} sin confirmar`,
    todayCount: (count: number) =>
      count === 0 ? "Todavía nada hoy" : count === 1 ? "1 pago hoy" : `${count} pagos hoy`,
    phoneMissingTitle: "Falta tu celular",
    phoneMissingBody: "Sin él, la mayoría de pagos no se confirman.",
    phoneOk: "Este celular está avisando tus pagos",
    quickTitle: "Accesos rápidos",
    quickUpload: "Subir comprobante",
    quickPayments: "Ingresos",
    quickSuspicious: "Pagos sospechosos",
    quickConnections: "Conexiones",
    recentTitle: "Ingresos recientes",
    seeAll: "Ver todo",
    noRecent: "Todavía no entra ningún pago hoy.",
    noName: "Sin nombre",
    unavailable: "Esto todavía no está disponible desde el celular.",
    unavailableBody: "Míralo en el panel mientras tanto.",
    loadFailed: "No pudimos cargar esto.",
    retry: "Reintentar",
    back: "Atrás",
    close: "Cerrar",
  },
  payments: {
    title: "Ingresos",
    intro: "Cada pago que entró al negocio, con su veredicto.",
    periodTitle: "Periodo",
    periods: { today: "Hoy", week: "7 días", month: "30 días", all: "Todos" },
    filters: {
      all: "Todos",
      VERIFIED: "Verificado",
      PENDING: "Pendiente",
      UNCONFIRMED: "Sin confirmar",
      NOT_FOUND: "No confirmado",
    },
    empty: "No hay pagos con este filtro.",
    loadingMore: "Cargando más…",
  },
  payment: {
    phraseVerified: "El banco confirmó que la plata entró.",
    phraseUnconfirmed: "Tu banco avisó; falta el comprobante o tu confirmación. No entregues todavía.",
    phrasePending: "Hay comprobante, pero el banco todavía no avisa. No entregues todavía.",
    phraseNotFound: "No encontramos este pago en los avisos del banco. No entregues.",
    dataTitle: "Datos del pago",
    bank: "Banco",
    destination: "Cuenta de destino",
    reference: "Referencia",
    confirmedAt: "Confirmado el",
    howTitle: "Cómo llegó",
    bankTold: "Tu banco lo avisó",
    twoWays: "Tu banco avisó lo mismo por dos lados. Es la confirmación más fuerte.",
    noNotices: "Tu banco todavía no avisa este pago.",
    channels: {
      EMAIL: "Correo del banco",
      SMS: "SMS del banco",
      PUSH: "Notificación del banco",
      SIMULATED: "Aviso de prueba",
    } as Record<string, string>,
    confirm: "Confirmar el pago",
    confirmTitle: "¿Ya sabes de quién es este pago?",
    confirmBody: "El banco ya avisó que entró. Confírmalo si ya lo cuadraste con el cliente.",
    confirmBodyNoNotice: "El banco todavía no avisa. Confírmalo solo si ya viste la plata en tu cuenta.",
    confirmYes: "Sí, ya lo cuadré",
    confirmCancel: "Cancelar",
    confirmed: "Listo, quedó verificado.",
    alreadyVerified: "Ese pago ya estaba verificado.",
    notFound: "Ese pago no existe.",
  },
  upload: {
    title: "Subir un comprobante",
    camera: "Tomar una foto",
    cameraHint: "Apunta al comprobante",
    gallery: "Elegir de mis fotos",
    galleryHint: "Una captura que ya tienes",
    file: "Subir un archivo",
    fileHint: "Una imagen guardada en el celular",
    send: "Subir este comprobante",
    other: "Elegir otro",
    cameraDenied: "Sin permiso de cámara. Actívalo en los ajustes del celular.",
    galleryDenied: "Sin permiso para ver tus fotos.",
    onlyImages: "Solo leemos imágenes. Si es un PDF, súbelo con una captura.",
    preparing: "Preparando tu comprobante…",
    preparingHint: "Leemos el comprobante y lo cruzamos con los avisos de tu banco.",
    failed: "No pudimos subir el comprobante.",
    tryAgain: "Intentar otra vez",
    amountLabel: "Valor del comprobante",
    date: "Fecha",
    payer: "Quién pagó",
    understood: "Entendido",
    seeDetail: "Ver el detalle",
    seeOriginal: "Ver el original",
    tooLarge: "La imagen pesa más de 10 MB. Sube una captura más liviana.",
    empty: "No llegó ninguna imagen. Elígela otra vez.",
    results: {
      VERIFIED: { title: "¡Sí entró!", body: "Tu banco ya avisó este pago y el comprobante coincide. Puedes entregar.", badge: "Verificado" },
      PENDING: {
        title: "Todavía no cruza",
        body: "Tu banco no ha avisado este pago. Espera el «Verificado» antes de entregar. Apenas avise, lo verificamos solos.",
        badge: "Pendiente",
      },
      ATTACHED: { title: "Foto guardada", body: "Ese pago ya estaba, pero le faltaba la foto. Ya quedó.", badge: "Verificado" },
      DUPLICATE: {
        title: "No cruza, está repetido",
        body: "Este comprobante ya se había usado. No lo sumamos otra vez. No entregues.",
        badge: "Duplicado",
      },
      DUPLICATE_MAYBE: {
        title: "Parece repetido",
        body: "Ya hay un pago con el mismo monto y la misma hora. No lo sumamos otra vez. No entregues hasta revisarlo.",
        badge: "Duplicado",
      },
      WRONG_DESTINATION: {
        title: "No cruza, fue a otra cuenta",
        body: "Esa plata no llegó a una de tus cuentas. No entregues.",
        bodyTo: (destination: string) => `La plata llegó a ${destination}, y esa no es una de tus cuentas. No entregues.`,
        badge: "Otra cuenta",
      },
      REJECTED: { title: "No pudimos leerlo", body: "Sube una captura clara de la pantalla donde el banco confirma el envío.", badge: "No se pudo leer" },
    },
  },
  connections: {
    title: "Conexiones",
    intro: "Así se entera SíEntró de tus pagos.",
    phoneTitle: "Este celular",
    phoneBody: "Los avisos que tu banco te manda al celular.",
    phoneOk: "Activo",
    phoneMissing: "Falta un permiso",
    gmailTitle: "Correos del banco",
    gmailBody: "Los correos que tu banco te manda cuando entra plata.",
    gmailOn: "Conectado",
    gmailOff: "Sin conectar",
    banksTitle: "Mis bancos",
    banksNone: "Ninguno",
    banksCount: (count: number) => (count === 1 ? "1 banco" : `${count} bancos`),
    banksBody: (names: string[]) =>
      names.length === 0
        ? "Agrega las cuentas donde recibes."
        : names.length <= 2
          ? names.join(" y ")
          : `${names.slice(0, 2).join(", ")} y ${names.length - 2} más`,
    devicesTitle: "Celulares",
    devicesBody: "Los celulares que le avisan a tu negocio.",
    devicesCount: (count: number) => (count === 0 ? "Ninguno" : count === 1 ? "1 celular" : `${count} celulares`),
    unknown: "Sin datos",
  },
  banks: {
    title: "Mis bancos",
    intro: "Las cuentas donde recibes. Así te avisamos si un comprobante es de una transferencia a otra cuenta.",
    empty: "No has agregado cuentas.",
    emptyBody: "Agrega el banco donde te pagan.",
    add: "Agregar banco",
    endsIn: (last4: string) => `Termina en ${last4}`,
    remove: (name: string) => `Quitar ${name}`,
    removeTitle: "¿Quitar esta cuenta?",
    removeBody: "Los comprobantes a esta cuenta ya no se van a reconocer como tuyos.",
    removeYes: "Quitar",
    removeCancel: "Cancelar",
    removed: "Cuenta quitada",
    alreadyGone: "Esa cuenta ya no existe.",
    addTitle: "Agregar banco",
    pickBank: "Elige el banco",
    last4: "Últimos 4 dígitos (opcional)",
    last4Invalid: "Son los últimos 4 dígitos.",
    label: "Nombre para reconocerla (opcional)",
    labelPlaceholder: "Ahorros del local",
    save: "Guardar",
    pickFirst: "Elige un banco.",
    added: "Cuenta agregada",
  },
  suspicious: {
    title: "Pagos sospechosos",
    intro: "Comprobantes que no cuadran. Revísalos antes de entregar.",
    empty: "No hay pagos sospechosos. Bien.",
    kinds: {
      DUPLICATE: "Comprobante repetido",
      NOT_FOUND: "El banco no lo avisó",
      TAMPERED: "Posible edición",
      WRONG_DESTINATION: "Otra cuenta",
    } as Record<string, string>,
  },
} as const;

export const noticeStatusLabel = (
  paymentStatus: string | null | undefined,
  paymentOrigin: string | null | undefined,
): { label: string; tone: "green" | "amber" | "gray" | "red" } | null => {
  switch (paymentStatus) {
    case "VERIFIED":
      return { label: "Verificado", tone: "green" };
    case "PENDING":
      return paymentOrigin === "WHATSAPP"
        ? { label: "Esperando al banco", tone: "amber" }
        : { label: "Sin comprobante", tone: "amber" };
    case "NOT_FOUND":
      return { label: "No encontrado", tone: "gray" };
    case "DUPLICATE":
      return { label: "Duplicado", tone: "red" };
    case "WRONG_DESTINATION":
      return { label: "Otra cuenta", tone: "red" };
    case "TAMPERED":
      return { label: "Posible edición", tone: "red" };
    default:
      return null;
  }
};

export const paymentStatusLabel = (
  status: string,
  origin: string,
): { label: string; tone: "green" | "amber" | "gray" | "red" } => {
  if (status === "PENDING") return { label: origin === "BANK" ? "Sin confirmar" : "Pendiente", tone: "amber" };
  if (status === "NOT_FOUND") return { label: "No confirmado", tone: "gray" };
  return noticeStatusLabel(status, origin) ?? { label: status, tone: "gray" };
};
