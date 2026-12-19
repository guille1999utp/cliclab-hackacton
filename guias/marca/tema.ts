import type { TextStyle, ViewStyle } from "react-native";

/**
 * SíEntró · sistema visual de la app. Cópialo a mobile/src/tema.ts.
 * Son los mismos valores del panel (web/app/globals.css). Ningún color va suelto en una pantalla.
 */

export const color = {
  // Superficies
  paper: "#F3EFEB", // fondo de toda la app
  sand: "#EAE3DC", // botón secundario, fila presionada, esqueletos
  card: "#FFFFFF", // tarjetas y campos
  line: "#E2DBD3", // separadores y bordes

  // Tinta
  ink: "#1E1E1E", // títulos, textos y botón principal
  inkSoft: "#625E66", // textos secundarios
  inkFaint: "#8A8590", // solo el texto de ejemplo de un campo; nunca información

  // Marca
  indigo: "#4F3DD6", // logo, foco del campo y enlaces
  violet: "#9C93E8", // degradado
  lilac: "#BFB8FF", // degradado
  lime: "#E0FF98", // acento: ícono sobre tinta y destello de «acaba de entrar»
  limePressed: "#C9F06A",
  peach: "#FFDDC4", // degradado
  sky: "#D1F3F5", // degradado suave

  danger: "#BE123C", // desvincular y errores de un campo
} as const;

/** Solo para estados. `bg` es la insignia, `fg` su texto e ícono, `dot` el punto de una fila. */
export const estado = {
  ok: { bg: "#D1FAE5", fg: "#064E3B", dot: "#059669" }, // Activo, Enviado, Verificado
  espera: { bg: "#FEF3C7", fg: "#78350F", dot: "#D97706" }, // En cola, Esperando al banco
  mal: { bg: "#FFE4E6", fg: "#881337", dot: "#E11D48" }, // Rechazado
  neutro: { bg: "#E4E4E7", fg: "#27272A", dot: "#71717A" }, // Apagado, No encontrado
} as const;

/** Múltiplos de 4. Margen lateral de toda pantalla: `l`. */
export const espacio = { xs: 4, s: 8, m: 12, base: 16, l: 20, xl: 28, xxl: 40 } as const;

/** Campo y botón 16, tarjeta y hoja 28, insignia redonda. No hay otros. */
export const radio = { campo: 16, icono: 14, panel: 28, insignia: 999 } as const;

const titulo = "BricolageGrotesque_700Bold";
const texto = "Geist_400Regular";
const medio = "Geist_500Medium";
const fuerte = "Geist_600SemiBold";

/** En Android el peso lo da el archivo de la fuente: nunca le sumes `fontWeight`. */
export const tipo = {
  portada: { fontFamily: titulo, fontSize: 40, lineHeight: 42, letterSpacing: -1.8, color: color.ink },
  titulo: { fontFamily: titulo, fontSize: 30, lineHeight: 34, letterSpacing: -1.2, color: color.ink },
  seccion: { fontFamily: titulo, fontSize: 20, lineHeight: 25, letterSpacing: -0.5, color: color.ink },
  monto: { fontFamily: titulo, fontSize: 44, lineHeight: 48, letterSpacing: -2, color: color.ink },
  cuerpo: { fontFamily: texto, fontSize: 16, lineHeight: 24, color: color.ink },
  cuerpoMedio: { fontFamily: medio, fontSize: 16, lineHeight: 24, color: color.ink },
  boton: { fontFamily: fuerte, fontSize: 16, lineHeight: 20 },
  detalle: { fontFamily: texto, fontSize: 14, lineHeight: 20, color: color.inkSoft },
  insignia: { fontFamily: medio, fontSize: 13, lineHeight: 16 },
  /** Montos y horas en listas: los números no bailan al cambiar. */
  cifra: { fontFamily: fuerte, fontSize: 16, lineHeight: 22, color: color.ink, fontVariant: ["tabular-nums"] },
} satisfies Record<string, TextStyle>;

/** Solo una tarjeta por pantalla flota; las demás van planas. */
export const sombra = {
  flotante: { boxShadow: "0px 10px 30px rgba(40, 30, 70, 0.10)" },
  hoja: { boxShadow: "0px -8px 40px rgba(40, 30, 70, 0.16)" },
} satisfies Record<string, ViewStyle>;

/** Duraciones en ms. Curva: `Easing.bezier(...curva)`. */
export const tiempo = { toque: 120, estado: 220, entrada: 450, escalon: 60 } as const;
export const curva = [0.16, 1, 0.3, 1] as const;
