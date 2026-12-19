/** Recorrido guiado: cada módulo tiene el suyo y al final ofrece el del siguiente. */
export interface TourStep {
  /** `data-tour` o `id` de lo que se ilumina. Sin él, la tarjeta va al centro. */
  target?: string;
  title: string;
  text: string;
}

export const TOURS: { href: string; label: string; steps: TourStep[] }[] = [
  {
    href: "/inicio",
    label: "Inicio",
    steps: [
      { title: "Así funciona SíEntró", text: "Tu cajero manda la foto del comprobante por WhatsApp. El bot la lee, la cruza con el aviso de tu banco y le contesta si la plata entró. Aquí lo ves todo." },
      { target: "conexiones", title: "Por dónde avisa tu banco", text: "Tu Gmail y tu celular Android nos cuentan cada pago. Si alguno sale desconectado, tócalo para conectarlo." },
      { target: "kpis", title: "Cómo va tu día", text: "Cuánto entró hoy, cómo vas frente a ayer a esta misma hora y tus últimos siete días. Pasa el cursor o toca una barra para ver su cifra." },
      { target: "lista", title: "Los pagos, apenas entran", text: "Aparecen solos, sin recargar la página. Toca uno para ver quién lo confirmó." },
      { target: "sonido", title: "Que te lo diga en voz alta", text: "Activa el sonido y el panel anuncia cada pago. Tú eliges la voz, la velocidad y el volumen." },
    ],
  },
  {
    href: "/pagos",
    label: "Pagos",
    steps: [
      { target: "estados", title: "Cada pago tiene un estado", text: "Verificado quiere decir que el banco ya lo confirmó. A los demás les falta algo." },
      { target: "resumen", title: "Cuánto suman", text: "El total solo cuenta la plata que entró a tu banco. La barra la reparte por estado y en «Ver estados» te explicamos qué significa cada uno." },
      { target: "buscar", title: "Encuentra un pago", text: "Búscalo por nombre, referencia o monto. En el botón de filtros escoges fechas, banco y cuánta plata." },
      { target: "lista", title: "Todo el detalle", text: "Toca un pago y se abre con su comprobante, el aviso del banco y quién lo mandó." },
      { target: "subir", title: "Revisa un comprobante aquí", text: "Súbelo con este botón o arrástralo a cualquier parte de esta pantalla. Te decimos si cruza o no." },
    ],
  },
  {
    href: "/asistente",
    label: "Asistente",
    steps: [
      { target: "preguntar", title: "Pregúntale como a una persona", text: "Cuánto vendiste, por qué cambió, quién te paga más. Responde con tus pagos reales y, si sirve, con una gráfica o una hoja de Excel." },
      { target: "adjuntar", title: "Mándale un comprobante", text: "Con este botón, pegándolo o arrastrándolo. Lo lee, lo cruza con tu banco y te dice si entró." },
      { target: "dictar", title: "Háblale si vas de afán", text: "Dicta con el micrófono. Puedes mandarlo de una vez, pasarlo a texto para revisarlo o descartarlo." },
      { target: "preguntar", title: "También hace las cosas", text: "Pídele registrar un ingreso o verificar un pago. Antes de cambiar algo te muestra qué va a hacer y espera tu sí." },
    ],
  },
  {
    href: "/sospechosos",
    label: "Sospechosos",
    steps: [
      { target: "totales", title: "La plata en duda", text: "Cuántos comprobantes raros llegaron y cuánto suman. Ninguno se cuenta como plata que entró." },
      { target: "estados", title: "Abiertos y resueltos", text: "Abiertos son los que te faltan por revisar. En «Ver estados» está por qué cae uno aquí." },
      { target: "lista", title: "Tú decides", text: "Si el pago era real, márcalo como legítimo. Si no, descártalo. Las dos decisiones quedan guardadas." },
    ],
  },
  {
    href: "/avisos",
    label: "Avisos",
    steps: [
      { target: "filtro", title: "Lo que mandó tu banco", text: "En «Pagos recibidos» está la plata que entró. En «Descartados» quedan extractos, códigos y publicidad." },
      { target: "lista", title: "Cada aviso, cruzado", text: "Revisamos tu correo cada segundo y tu celular al instante. En verde están los que ya tienen comprobante." },
    ],
  },
  {
    href: "/ajustes",
    label: "Ajustes",
    steps: [
      { target: "negocio", title: "Tu negocio", text: "El nombre que ve tu cajero en el bot y el titular de la cuenta, para reconocer los comprobantes que son para ti." },
      { target: "correo", title: "El correo del banco", text: "Conecta el Gmail donde tu banco avisa los pagos. Solo buscamos los correos de tus bancos." },
      { target: "celulares", title: "Tu celular Android", text: "Lee las notificaciones y los SMS del banco. Sirve para lo que nunca llega por correo." },
      { target: "cuentas", title: "Dónde recibes", text: "Con tus cuentas agregadas, te avisamos si un comprobante es de una transferencia a otra." },
      { target: "whatsapp", title: "Quién puede preguntar", text: "Agrega el número de cada cajero. Solo ellos pueden mandarle comprobantes al bot." },
    ],
  },
];
