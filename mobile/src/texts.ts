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
    device: (model: string) => `Este celular: ${model}`,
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
