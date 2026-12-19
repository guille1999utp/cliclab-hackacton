"use client";

/* ───────────────────────────────────────────────────────────────────────────
 * Motor de movimiento de los modales.
 *
 * La idea de fondo (y por qué se ve fluido en vez de "pop"): el modal NO se
 * escala. Lo que se anima es una *caja contenedora* con `overflow: hidden` que
 * viaja y crece desde el rectángulo exacto del botón que lo abrió hasta el
 * rectángulo final del modal. El contenido vive dentro, ya montado a su tamaño
 * definitivo, y solo se revela: entra desenfocado y un pelín pequeño, y se va
 * aclarando mientras la caja lo destapa.
 *
 * Por eso el radio, el fondo y la sombra pueden interpolar del botón al modal
 * sin deformarse: son propiedades de la caja, no de un `scale`.
 *
 * Aquí viven las curvas, los tiempos y la geometría. El componente que los usa
 * es `./modal.tsx`.
 * ─────────────────────────────────────────────────────────────────────────── */

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/* ── 1. Curvas ────────────────────────────────────────────────────────────── */

type Pt = readonly [number, number];
type Seg = readonly [Pt, Pt, Pt, Pt];

/**
 * La curva "ola" — el corazón de la sensación.
 *
 * No es un `ease-out` normal. Arranca contenida, pega un tirón fuerte entre el
 * 15% y el 25% del tiempo (recorre de 0.20 a 0.76 en ese suspiro) y después se
 * asienta larguísimo y suave hasta el final. Ese arranque retenido + estirón +
 * aterrizaje lento es lo que lee como "fluido" y no como "salta".
 *
 * Son dos tramos cúbicos encadenados; ambos son monótonos en x, así que se
 * puede resolver t por bisección sin ambigüedad.
 */
const WAVE: readonly Seg[] = [
  [
    [0, 0],
    [0.308, 0.19],
    [0.107, 0.633],
    [0.288, 0.866],
  ],
  [
    [0.288, 0.866],
    [0.382, 0.987],
    [0.656, 1],
    [1, 1],
  ],
];

function axis(seg: Seg, t: number, i: 0 | 1): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * seg[0][i] +
    3 * mt * mt * t * seg[1][i] +
    3 * mt * t * t * seg[2][i] +
    t * t * t * seg[3][i]
  );
}

function solveSegment(seg: Seg, x: number): number {
  let lo = 0;
  let hi = 1;
  // 22 pasos ⇒ error < 2.4e-7 en t. Sobra para 60/120fps.
  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) / 2;
    if (axis(seg, mid, 0) < x) lo = mid;
    else hi = mid;
  }
  return axis(seg, (lo + hi) / 2, 1);
}

/** La curva "ola". `x` y el retorno van de 0 a 1. */
export function easeWave(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x <= WAVE[0][3][0]
    ? solveSegment(WAVE[0], x)
    : solveSegment(WAVE[1], x);
}

/** Una curva cúbica cualquiera, con la misma firma que `cubic-bezier()` en CSS. */
export function cubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (x: number) => number {
  const seg: Seg = [
    [0, 0],
    [x1, y1],
    [x2, y2],
    [1, 1],
  ];
  return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : solveSegment(seg, x));
}

/** La de las hojas inferiores: sale disparada y aterriza sin rebote. */
export const easeSheet = cubicBezier(0.32, 0.72, 0, 1);

/** Salida cúbica: rápido al principio, frena al final. Para el cierre. */
export function easeOut(x: number): number {
  return 1 - (1 - x) ** 3;
}

/** Entrada cúbica: arranca lento. Para desvanecer el fondo al cerrar. */
export function easeIn(x: number): number {
  return x * x * x;
}

/** Simétrica. Para el radio cuando el destino es pantalla completa. */
export function easeInOut(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

export function linear(x: number): number {
  return x;
}

/* ── 2. Tiempos ───────────────────────────────────────────────────────────── */

export const MODAL_TIMING = {
  /** Viaje + crecimiento de la caja, del botón al modal. */
  morph: 700,
  /** Fondo, sombra y radio de la caja tomando los del modal. */
  skin: 300,
  /**
   * Radio cuando el destino ocupa la pantalla: se "desenrolla" mucho más lento
   * que el resto. Si fuera a la misma velocidad, las esquinas se cuadrarían de
   * golpe al principio y el resto del viaje se vería sin vida.
   */
  radiusEdgeToEdge: 1200,
  /**
   * Cierre: el mismo recorrido de vuelta, con la misma curva.
   *
   * Va algo más corto que la apertura porque al cerrar uno ya decidió y
   * esperar molesta — pero no mucho más: a 340ms el modal desaparecía antes de
   * que se viera adónde iba y se leía como un corte, no como una vuelta.
   */
  exit: 620,
  /**
   * El fondo y el radio del botón se toman en la segunda mitad, no al empezar.
   * Al abrir, la caja adopta la piel del modal en los primeros 300ms; al
   * cerrar, el espejo es adoptarla de vuelta al final — así el modal se
   * convierte en botón justo cuando llega, no a mitad de camino.
   */
  exitSkinDelay: 260,
  exitSkin: 300,
  /** El contenido se va antes de que la caja aterrice, pero sin prisa. */
  exitContentDelay: 180,
  exitContent: 380,
  /**
   * La X se va la primera. Es el único elemento que el ojo sigue durante el
   * cierre —está en una esquina, aislado y con contraste—, así que si dura lo
   * mismo que el resto se la ve flotando sobre una caja ya vacía y el cierre
   * parece roto.
   */
  exitClose: 160,
  /**
   * El relevo final: la caja se apaga mientras el botón real vuelve.
   *
   * Sin esto, el último tramo del cierre era una caja ya con la forma y el
   * color del botón pero **vacía** —el contenido del modal se había ido en
   * `exitContent`—, y al desmontarse aparecía el texto del botón de golpe. Ese
   * corte seco es lo único que delataba que ahí había dos cosas distintas.
   *
   * Ahora se cruzan: la caja se desvanece a la vez que el botón entra desde un
   * poco de desenfoque, así que el contenido *aparece* en lugar de saltar.
   */
  exitHandoff: 200,
  /** Desde cuánto desenfoque entra el botón en ese relevo. */
  exitHandoffBlur: 5,
  /**
   * Cuando el contenido cambia con el modal ya abierto —se pasa de paso, llegan
   * unos datos, se despliega un campo—, la caja acompaña en vez de saltar.
   *
   * Corto a propósito: esto no es un viaje, es un ajuste. El contenido nuevo ya
   * está ahí y lo que se está resolviendo es solo cuánto sitio ocupa, así que
   * alargarlo se siente como esperar a que el modal "termine de pensar".
   */
  reflow: 300,
} as const;

/**
 * Los menús desplegables usan el mismo truco de la caja que crece, pero más
 * corto. Un menú es un gesto de paso —se abre para elegir y se va— y a 700ms
 * se siente pesado; un modal, en cambio, es un sitio al que se entra y ahí el
 * viaje largo se agradece.
 */
export const POPUP_TIMING = {
  morph: 420,
  skin: 200,
  exit: 300,
  exitContent: 170,
  /** La sombra tarda un pelín en aparecer: antes de tiempo delata la caja. */
  shadowDelay: 90,
  /**
   * El mismo relevo final que en el modal (ver `MODAL_TIMING.exitHandoff`): la
   * caja se apaga sobre el botón, que aquí nunca se escondió, así que lo que se
   * ve es el botón reapareciendo poco a poco en vez de de golpe.
   */
  exitHandoff: 130,
} as const;

/* ── Palabras del título ──────────────────────────────────────────────────── */

/** Cuánto sube cada palabra antes de colocarse, en px. */
export const WORD_SHIFT_PX = 12;
/**
 * Separación entre una palabra y la siguiente, en fracción del tiempo total.
 * Sobre los 700ms del morph son unos 60ms: lo justo para que se lea como que
 * se van colocando y no como que aparecen de una.
 *
 * Es un paso **fijo**, no un tramo repartido entre las palabras: repartiendo,
 * un título de dos palabras dejaba la segunda esperando casi 300ms —una pausa
 * larguísima— mientras que uno de seis las amontonaba.
 */
const WORD_STEP = 0.09;
/** Tope de lo que puede ocupar el escalonado, para títulos largos. */
const WORD_SPAN_MAX = 0.45;

/**
 * Reparte un progreso global entre varias palabras, cada una con su retraso.
 *
 * Es lo que hace que el título no llegue de una pieza sino acomodándose: las
 * palabras se colocan una tras otra mientras la caja todavía crece, igual que
 * cuando un texto se reparte en dos líneas al cambiar de sitio.
 */
export function wordProgress(index: number, total: number, t: number): number {
  if (total <= 1) return t <= 0 ? 0 : t >= 1 ? 1 : easeWave(t);
  const step = Math.min(WORD_STEP, WORD_SPAN_MAX / (total - 1));
  const span = step * (total - 1);
  const raw = (t - index * step) / (1 - span);
  return raw <= 0 ? 0 : raw >= 1 ? 1 : easeWave(raw);
}

/** Con qué letra está escrita una palabra. */
export interface WordStyle {
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  fontSize: number;
  letterSpacing: string;
  lineHeight: string;
  color: string;
}

/** Una palabra medida en su sitio: dónde está y con qué pinta. */
export interface WordBox {
  text: string;
  rect: Rect;
  style: WordStyle;
}

export function wordStyleOf(el: Element): WordStyle {
  const s = window.getComputedStyle(el);
  return {
    fontFamily: s.fontFamily,
    fontWeight: s.fontWeight,
    fontStyle: s.fontStyle,
    fontSize: parseFloat(s.fontSize) || 16,
    letterSpacing: s.letterSpacing,
    lineHeight: s.lineHeight,
    color: s.color,
  };
}

/** La palabra que ya vive en su propio `<span>` (las del título). */
export function wordBoxOf(el: HTMLElement): WordBox {
  return {
    text: el.textContent ?? "",
    rect: rectOf(el),
    style: wordStyleOf(el),
  };
}

/**
 * Mide cada palabra visible de un elemento, una a una.
 *
 * Es lo que permite que el texto del botón *viaje* hasta el título en vez de
 * desvanecerse aquí y aparecer allá: hacen falta las coordenadas de cada
 * palabra en su origen, y el DOM no las da — un botón es una caja con texto
 * dentro, sin nada que marque dónde empieza y acaba cada palabra. Un `Range`
 * sobre los nodos de texto sí lo sabe.
 */
export function measureWords(el: HTMLElement): WordBox[] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const out: WordBox[] = [];
  let node = walker.nextNode();

  while (node) {
    const text = node.nodeValue ?? "";
    const parent = node.parentElement;
    if (parent) {
      const style = wordStyleOf(parent);
      const word = /\S+/g;
      let match = word.exec(text);
      while (match) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const r = range.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          out.push({
            text: match[0],
            rect: {
              top: r.top,
              left: r.left,
              width: r.width,
              height: r.height,
            },
            style,
          });
        }
        match = word.exec(text);
      }
    }
    node = walker.nextNode();
  }
  return out;
}

/**
 * ¿Dicen lo mismo? Sin tildes, sin mayúsculas y sin espacios de más, porque
 * «Invitar usuario» en un botón y en un título rara vez vienen escritos igual.
 */
export function sameLabel(a: string, b: string): boolean {
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");
  return norm(a) === norm(b) && norm(a).length > 0;
}

/* ── El vuelo del texto ───────────────────────────────────────────────────── */

/**
 * Las palabras viajan entre lo que se pulsó y lo que se abrió.
 *
 * Cuando el botón dice lo mismo que el panel —«Invitar usuario» en los dos, o
 * el nombre y el correo que aparecen tanto en el pie de la barra como dentro de
 * su menú—, no tiene sentido que el texto se desvanezca aquí y reaparezca allá:
 * es el mismo texto, y lo que hace falta es verlo moverse. Sirve en los dos
 * sentidos: al abrir va del botón al panel, al cerrar del panel al botón.
 *
 * ── Por qué van DOS copias por palabra ──────────────────────────────────────
 * La letra de un botón y la de un título no son la misma: cambian de familia,
 * de grosor y de tamaño. Y una tipografía no se puede interpolar. Con una sola
 * copia había que elegir una de las dos, así que en el primer fotograma la
 * palabra del botón se sustituía de golpe por otra con distinta forma — un
 * saltito pequeño pero muy visible, justo al empezar.
 *
 * Así que vuelan dos: una escrita como el origen y otra como el destino,
 * recorriendo exactamente el mismo camino y cruzándose por el medio. En el
 * fotograma cero se ve exactamente el texto de partida; en el último, el de
 * llegada. No hay ningún instante en que algo cambie de golpe.
 *
 * Van en una capa aparte, fija a la pantalla. Tienen que estar fuera de lo que
 * se abre porque su contenido va desenfocado y encogido mientras la caja se
 * mueve, y estas palabras necesitan lo contrario: ir nítidas y por su cuenta.
 *
 * Al llegar, la copia queda exactamente encima del texto real, así que el
 * relevo no se ve.
 */
export interface TitleFlight {
  paint: (t: number) => void;
  /**
   * Cambia el destino si lo que se abre creció a media animación.
   *
   * Las medidas se reciben ya hechas y no se toman aquí a propósito: solo valen
   * si se leen con todo momentáneamente en reposo, y eso es cosa de quien lleva
   * la animación.
   */
  retarget: (to: WordBox[]) => void;
  land: () => void;
}

/** La copia se pinta con SU tipografía y se escala respecto a su propio cuerpo. */
function styleClone(clone: HTMLElement, text: string, style: WordStyle) {
  clone.textContent = text;
  Object.assign(clone.style, {
    position: "absolute",
    left: "0",
    top: "0",
    transformOrigin: "left top",
    fontFamily: style.fontFamily,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    fontSize: `${style.fontSize}px`,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    color: style.color,
    whiteSpace: "pre",
  });
}

/**
 * @param from De dónde sale cada palabra.
 * @param to A dónde va cada una.
 * @param hide Los elementos reales que hay que apagar mientras dura el vuelo —
 *   de los dos lados: si el de partida se queda encendido, se ve el mismo texto
 *   en dos sitios a la vez.
 * @param onLand Qué hacer en cuanto las palabras llegan. Sirve para devolver el
 *   botón cuando lo que se abre no se le pone encima (una hoja inferior lo deja
 *   a la vista): mientras el texto va por el aire el botón está apartado, y en
 *   el momento en que aterriza puede volver sin que se note el relevo.
 */
export function spawnWordFlight(
  from: WordBox[],
  to: WordBox[],
  hide: HTMLElement[],
  onLand?: () => void,
): TitleFlight | null {
  // Si no coinciden palabra por palabra no hay nada que emparejar, y forzarlo
  // se vería peor que no hacerlo: mejor el escalonado de siempre.
  const n = from.length;
  if (!n || to.length !== n) return null;
  if (
    from.some((w) => w.rect.width === 0) ||
    to.some((w) => w.rect.width === 0)
  ) {
    return null;
  }

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, {
    position: "fixed",
    inset: "0",
    pointerEvents: "none",
    // Por encima de lo que se abre (z-50), que es de donde salen y a donde van.
    zIndex: "51",
  });

  const pairs = from.map((a, i) => {
    const salida = document.createElement("span");
    const llegada = document.createElement("span");
    styleClone(salida, a.text, a.style);
    styleClone(llegada, to[i].text, to[i].style);
    layer.append(salida, llegada);
    return { salida, llegada };
  });

  document.body.appendChild(layer);
  // El texto real espera apagado; las copias son las que se ven moverse.
  for (const el of hide) el.style.opacity = "0";

  let landed = false;
  const land = () => {
    if (landed) return;
    landed = true;
    layer.remove();
    for (const el of hide) el.style.removeProperty("opacity");
    onLand?.();
  };

  const paint = (t: number) => {
    // En cuanto las palabras llegan se cede el sitio al texto real, sin esperar
    // a que termine el resto. A pantalla completa el radio tarda 1200ms, y
    // aguantar hasta entonces dejaba medio segundo de copias colgadas de una
    // capa fija: si algo se movía por debajo, no las seguía.
    if (t >= 1) {
      land();
      return;
    }
    for (let i = 0; i < n; i += 1) {
      const p = wordProgress(i, n, t);
      const a = from[i];
      const b = to[i];
      const x = a.rect.left + (b.rect.left - a.rect.left) * p;
      const y = a.rect.top + (b.rect.top - a.rect.top) * p;
      const ratio = b.style.fontSize / a.style.fontSize;
      // Cada copia se escala respecto a su propio cuerpo, así que las dos
      // ocupan lo mismo en cada fotograma y se superponen exactamente.
      const escalaSalida = 1 + (ratio - 1) * p;
      const escalaLlegada = 1 / ratio + (1 - 1 / ratio) * p;
      const pos = `translate(${x}px, ${y}px)`;
      pairs[i].salida.style.transform = `${pos} scale(${escalaSalida})`;
      pairs[i].llegada.style.transform = `${pos} scale(${escalaLlegada})`;
      // El cruce ocupa el tramo central: fuera de él se ve una sola letra,
      // limpia. Cruzarlas de punta a punta las deja medio transparentes casi
      // todo el rato y el texto se ve lavado.
      const cruce = p <= 0.3 ? 0 : p >= 0.7 ? 1 : (p - 0.3) / 0.4;
      pairs[i].salida.style.opacity = String(1 - cruce);
      pairs[i].llegada.style.opacity = String(cruce);
    }
  };

  // El fotograma cero se pinta aquí mismo, antes de devolver nada. Un `<span>`
  // recién creado está en el origen de la capa —la esquina superior izquierda
  // de la pantalla— y con las dos copias encima la una de la otra. Si por lo
  // que sea nadie llegara a pintarlo, eso es exactamente lo que se vería.
  paint(0);

  return {
    paint,
    retarget(next) {
      if (landed) return;
      // El destino se ha movido porque lo que se abre creció. Se apunta a donde
      // está ahora; como las palabras van a medio camino, la corrección se lee
      // como parte del propio recorrido.
      for (let i = 0; i < n && i < next.length; i += 1) {
        if (next[i].rect.width > 0) to[i] = next[i];
      }
    },
    land,
  };
}

/**
 * Empareja los textos marcados con `data-morph-text` entre dos elementos.
 *
 * Es la versión declarativa del relevo, para cuando lo que coincide no es la
 * etiqueta entera sino un trozo: en el pie de la barra lateral, el botón lleva
 * iniciales, nombre, correo y una flechita, y de todo eso solo el nombre y el
 * correo se repiten dentro del menú. Marcando los dos lados con el mismo
 * identificador, el motor sabe qué va con qué sin adivinar nada.
 *
 * @param shift Cuánto hay que correr los rectángulos del destino, para cuando
 *   el panel va a acabar en un sitio distinto de donde está ahora mismo.
 */
export function measureMorphPairs(
  source: HTMLElement,
  target: HTMLElement,
  shift: { top: number; left: number } = { top: 0, left: 0 },
): { from: WordBox[]; to: WordBox[]; hide: HTMLElement[] } {
  const from: WordBox[] = [];
  const to: WordBox[] = [];
  const hide: HTMLElement[] = [];

  for (const a of source.querySelectorAll<HTMLElement>("[data-morph-text]")) {
    const id = a.dataset.morphText;
    if (!id) continue;
    const b = target.querySelector<HTMLElement>(
      `[data-morph-text="${CSS.escape(id)}"]`,
    );
    if (!b) continue;
    const salida = measureWords(a);
    const llegada = measureWords(b);
    // Un par que no cuadra palabra por palabra se descarta entero, no a medias:
    // media frase volando y media desvaneciéndose se ve peor que ninguna.
    if (!salida.length || salida.length !== llegada.length) continue;
    from.push(...salida);
    to.push(
      ...llegada.map((w) => ({
        ...w,
        rect: {
          ...w.rect,
          top: w.rect.top + shift.top,
          left: w.rect.left + shift.left,
        },
      })),
    );
    hide.push(a, b);
  }

  return { from, to, hide };
}

/** Desenfoque del contenido al aparecer/desaparecer. */
export const MODAL_BLUR_PX = 8;
/**
 * El mismo desenfoque cuando el destino es la pantalla entera (2026-10-05).
 * En el celular el modal casi siempre nace de un botón a lo ancho, así que la
 * caja crece sobre todo hacia abajo; con 8 px de desenfoque encima el gesto se
 * leía como un fundido («se abre difuminado») y no como el botón que se
 * expande. Con poco desenfoque lo que se ve es la caja creciendo.
 */
export const MODAL_BLUR_PX_EDGE = 2;

/**
 * Escala del contenido al entrar. Se queda cerca de 1 a propósito: la
 * sensación de crecimiento la da la caja, no el texto. Escalar el texto de
 * verdad (0.3, 0.5) lo vuelve ilegible a media animación y se nota barato.
 */
export const MODAL_CONTENT_SCALE = 0.88;

/** Sin origen que morphear: aparición centrada, discreta. */
export const MODAL_PLAIN_SCALE = 0.94;
export const MODAL_PLAIN_DURATION = 350;

/* ── 3. Motor de interpolación ────────────────────────────────────────────── */

export interface Track {
  from: number;
  to: number;
  /** ms */
  duration: number;
  ease: (x: number) => number;
  /** ms */
  delay?: number;
}

export type Tracks = Record<string, Track>;

export interface TrackRun {
  /** Corta la animación donde esté. */
  cancel: () => void;
  /**
   * Cambia el destino de algunas propiedades **sin que den un salto**.
   *
   * Hace falta porque el destino no siempre se sabe al empezar: casi todos los
   * modales piden datos al abrirse, así que montan cortos y crecen a los pocos
   * cientos de milisegundos. Medir una sola vez al principio dejaba la caja
   * clavada al tamaño de antes y el contenido salía recortado.
   *
   * Cada propiedad retomada arranca de donde va ahora mismo —no del origen— y
   * recorre lo que le quede en el tiempo indicado, así que la corrección se ve
   * como una continuación y no como un tirón.
   */
  retarget: (to: Record<string, number>, duration?: number) => void;
}

/**
 * Interpola varias propiedades a la vez, cada una con su duración y su curva,
 * en un solo `requestAnimationFrame`.
 *
 * Que cada propiedad lleve su propio tiempo es justo lo que hace que no se vea
 * mecánico: la caja tarda 700ms en llegar, pero el fondo cambia en 300ms y el
 * radio puede tardar 1200ms. Todo empieza junto y termina cuando le toca.
 *
 * Devuelve una función para cancelar.
 */
export function runTracks(
  tracks: Tracks,
  onFrame: (values: Record<string, number>) => void,
  onDone?: () => void,
): TrackRun {
  /** La pista, ya en marcha: `at` es el instante en que empieza a contar. */
  interface Live {
    from: number;
    to: number;
    duration: number;
    ease: (x: number) => number;
    at: number;
  }

  const live: Record<string, Live> = {};
  for (const key of Object.keys(tracks)) {
    const t = tracks[key];
    live[key] = {
      from: t.from,
      to: t.to,
      duration: t.duration,
      ease: t.ease,
      at: t.delay ?? 0,
    };
  }

  const endsAt = () =>
    Object.values(live).reduce((max, t) => Math.max(max, t.at + t.duration), 0);

  const values: Record<string, number> = {};
  let raf = 0;
  let startedAt = 0;
  let elapsed = 0;
  let total = endsAt();
  let cancelled = false;

  const sample = (now: number) => {
    elapsed = now;
    for (const key of Object.keys(live)) {
      const t = live[key];
      const raw = t.duration <= 0 ? 1 : (now - t.at) / t.duration;
      const progress = raw <= 0 ? 0 : raw >= 1 ? 1 : raw;
      values[key] = t.from + (t.to - t.from) * t.ease(progress);
    }
    onFrame(values);
  };

  const frame = (now: number) => {
    if (cancelled) return;
    if (startedAt === 0) startedAt = now;

    sample(now - startedAt);

    if (elapsed >= total) {
      onDone?.();
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  // El fotograma cero se pinta YA, no en el primer `requestAnimationFrame`.
  // Si se dejara para el rAF, el navegador alcanzaría a pintar un fotograma
  // con el modal ya colocado en su sitio definitivo y se vería un destello
  // justo antes de que empiece a crecer desde el botón.
  sample(0);
  raf = requestAnimationFrame(frame);

  return {
    cancel() {
      cancelled = true;
      cancelAnimationFrame(raf);
    },
    retarget(to, duration) {
      if (cancelled) return;
      for (const key of Object.keys(to)) {
        const t = live[key];
        if (!t || t.to === to[key]) continue;
        // Arranca de donde va ahora: así la corrección continúa el movimiento
        // en vez de teletransportarlo.
        t.from = values[key] ?? t.from;
        t.to = to[key];
        t.at = elapsed;
        t.duration = duration ?? Math.max(120, t.duration - elapsed);
      }
      total = endsAt();
      if (raf === 0 || elapsed >= total) {
        // Se había dado por terminada; hay que volver a pedir fotogramas.
        raf = requestAnimationFrame(frame);
      }
    },
  };
}

/* ── 4. De dónde nace el modal ────────────────────────────────────────────── */

/** Un elemento con su geometría y su aspecto congelados en un instante. */
export interface OriginSpot {
  el: HTMLElement;
  rect: Rect;
  skin: Skin;
}

/**
 * De dónde salió la interacción, con toda su cadena.
 *
 * No basta con "qué se pulsó". Cuando se pulsa un ítem de un menú, ese ítem
 * está condenado: el menú se cierra en el mismo clic. Por eso se guardan las
 * tres piezas y cada una cubre lo que la anterior no puede.
 */
export interface ActivatedOrigin {
  /** Lo que se pulsó. */
  target: OriginSpot;
  /** El panel flotante que lo contenía (menú, lista…), si lo había. */
  panel: OriginSpot | null;
  /**
   * El botón que abrió ese panel — los tres puntitos, típicamente. Es el único
   * de los tres que sigue en pantalla cuando el menú ya se fue, así que es el
   * sitio al que el modal tiene que volver.
   */
  trigger: HTMLElement | null;
}

let lastActivated: ActivatedOrigin | null = null;

const ORIGIN_SELECTOR =
  "[data-modal-origin], button, [role='button'], a[href], [role='menuitem'], [role='option'], summary";

/**
 * Paneles flotantes de los que un modal puede nacer. Base UI marca sus popups
 * con estos roles y con un `id` al que apunta el `aria-controls` del botón que
 * los abre, así que la cadena entera se puede leer del DOM sin acoplarse a la
 * librería. `[data-modal-panel]` queda para paneles hechos a mano.
 */
const PANEL_SELECTOR =
  "[data-modal-panel], [role='menu'], [role='listbox'], [role='grid'], [popover]";

/**
 * El botón que abrió un panel, leído de la relación ARIA que ya existe.
 *
 * Se sube por los ancestros porque la caja que se ve —la que tiene fondo y
 * radio— no suele ser la misma que lleva el `id` y el `role`: en un menú, la
 * relación ARIA vive en el contenedor de fuera y lo visible es un hijo suyo.
 */
function triggerOf(panel: HTMLElement): HTMLElement | null {
  // Un disparador está, por definición, FUERA de lo que abre. Sin esta
  // comprobación un diálogo se señalaba a sí mismo: Base UI le pone al popup un
  // `aria-labelledby` que apunta a su propio título, así que el «sitio al que
  // volver» acababa siendo un `<h2>` que se desmonta con el modal — el punto
  // invisible al que volaba el que se cerraba.
  const outside = (el: HTMLElement | null) => (el && !panel.contains(el) ? el : null);
  let node: HTMLElement | null = panel;
  while (node) {
    const labelledBy = node.getAttribute("aria-labelledby");
    if (labelledBy) {
      const byLabel = outside(document.getElementById(labelledBy));
      if (byLabel) return byLabel;
    }
    if (node.id) {
      const byControls = outside(
        document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(node.id)}"]`),
      );
      if (byControls) return byControls;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Una fila o tarjeta que abre algo con un `onClick` y no es un botón (la fila
 * de la tabla de Egresos, la tarjeta del celular): se reconoce por la manito
 * (`cursor: pointer`), que es lo que ya declara que se puede tocar.
 *
 * Sin esto no había de dónde nacer y el modal caía a la aparición centrada y
 * difuminada — lo que Kevin vio al editar un gasto en el celular (2026-10-05).
 * Como el cursor se hereda, se sube hasta el ÚLTIMO ancestro que lo tiene: ese
 * es el que lo declara (la fila), no el texto que se tocó dentro. Lo que
 * ocupe casi toda la pantalla no vale: crecer desde ahí no se ve.
 */
function clickableAncestor(start: Element): HTMLElement | null {
  let found: HTMLElement | null = null;
  let node: Element | null = start;
  for (let depth = 0; node && depth < 12; depth++) {
    if (node === document.body || node === document.documentElement) break;
    if (!(node instanceof HTMLElement)) break;
    if (window.getComputedStyle(node).cursor !== "pointer") {
      if (found) break;
    } else {
      found = node;
    }
    node = node.parentElement;
  }
  if (!found) return null;
  const r = found.getBoundingClientRect();
  if (r.width * r.height > window.innerWidth * window.innerHeight * 0.6) return null;
  return found;
}

function spotOf(el: HTMLElement): OriginSpot {
  return { el, rect: rectOf(el), skin: skinOf(el) };
}

/**
 * Se mide aquí mismo, en el `pointerdown`, y no más tarde.
 *
 * Muchos modales se abren desde un ítem de menú, y el menú se cierra en el
 * mismo clic: para cuando el modal se monta, el botón ya no existe y no queda
 * nada que medir. Medirlo ahora cuesta un reflujo por pulsación —nada, y sobre
 * una interacción del usuario— y es lo que permite que el modal sepa de dónde
 * salió y adónde tiene que volver.
 */
function remember(event: Event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  // Lo que se pulsa dentro de la guía del panel (`guided-tour.tsx`) no es el
  // origen de nada: cuando un paso abre un modal, lo abre la guía, no el botón.
  // Sin este corte, «Siguiente» quedaba de origen del modal de Exportar, y el
  // morph —que esconde su origen mientras el modal está abierto— dejaba la guía
  // sin botón para avanzar.
  if (target.closest("[data-guided-tour]")) {
    lastActivated = null;
    return;
  }
  const el = target.closest<HTMLElement>(ORIGIN_SELECTOR) ?? clickableAncestor(target);
  if (!el) {
    lastActivated = null;
    return;
  }

  const panelEl = el.closest<HTMLElement>(PANEL_SELECTOR);
  // El disparador anterior sirve de red: si el panel no declara su relación
  // ARIA, lo que se pulsó justo antes de abrirlo es, casi siempre, el botón
  // que lo abrió. Solo vale si está fuera del propio panel.
  const previous = lastActivated?.target.el ?? null;
  const fallbackTrigger =
    previous && previous.isConnected && !panelEl?.contains(previous)
      ? previous
      : null;

  lastActivated = {
    target: spotOf(el),
    panel: panelEl ? spotOf(panelEl) : null,
    trigger: panelEl ? (triggerOf(panelEl) ?? fallbackTrigger) : null,
  };
}

if (typeof document !== "undefined") {
  // En captura, para enterarnos antes de que cualquier handler pare la
  // propagación. Solo leemos el target; no tocamos el evento.
  document.addEventListener("pointerdown", remember, true);
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Enter" || event.key === " ") remember(event);
    },
    true,
  );
}

/**
 * El último elemento accionable que el usuario pulsó, con su geometría del
 * momento. Es el origen por defecto del morph, y por eso las features no
 * necesitan pasar ninguna `ref`: el modal nace solito del botón que lo abrió.
 *
 * Se devuelve aunque el elemento ya no esté en el DOM — justo para eso se
 * guardó la medida.
 */
export function lastActivatedOrigin(): ActivatedOrigin | null {
  return lastActivated;
}

/**
 * De qué caja nace el modal.
 *
 * Si se pulsó dentro de un menú, nace del **panel entero**, no del ítem. Es lo
 * que hace que se lea como "el menú se convirtió en el modal" en vez de como
 * un modal que aparece encima; además el panel es una caja grande y con fondo,
 * así que el crecimiento se ve, mientras que una fila de 36px de alto no da de
 * sí para nada.
 *
 * PERO solo cuando lo que se pulsó ya no está: un ítem de menú, o una fila cuyo
 * modal padre se cerró en el mismo clic. Si el target sigue en pantalla, nace
 * de él. Es el caso de un picker (reloj, calendario, cuadrícula de íconos) que
 * abre ENCIMA de un modal que sigue abierto: el campo no desaparece, así que
 * crecer desde el panel entero —toda la tarjeta del formulario, que también
 * lleva `data-modal-panel`— se veía como si el modal viniera «de afuera hacia
 * adentro» en vez de del propio campo.
 */
export function originSpot(activated: ActivatedOrigin): OriginSpot {
  const { target, panel } = activated;
  if (panel && target.el.isConnected && onScreen(target.el)) return target;
  return panel ?? target;
}

/** Está en el layout y ocupa sitio (un elemento desmontado mide 0×0). */
function onScreen(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/* ── 5. Geometría ─────────────────────────────────────────────────────────── */

export function rectOf(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export interface Skin {
  radius: number;
  background: string;
  boxShadow: string;
}

export function skinOf(el: Element): Skin {
  const style = window.getComputedStyle(el);
  const box = el.getBoundingClientRect();
  // `rounded-full` computa a 16.7 millones de px. Interpolar desde ahí dejaría
  // la caja con forma de píldora hasta el último suspiro y luego cuadraría de
  // golpe. Lo que se ve de una píldora es la mitad de su lado corto, así que
  // ese es el radio del que hay que salir.
  const maxVisible = Math.min(box.width, box.height) / 2;
  const declared = parseFloat(style.borderTopLeftRadius) || 0;
  return {
    radius: Math.min(declared, maxVisible),
    // `backgroundColor` y no `background`: el shorthand arrastra la imagen y
    // las capas, y al interpolarlo entre dos elementos distintos parpadea.
    background: style.backgroundColor,
    boxShadow: style.boxShadow === "none" ? "none" : style.boxShadow,
  };
}

type Rgba = readonly [number, number, number, number];

/**
 * Los estilos computados siempre devuelven `rgb()` / `rgba()` (o
 * `color(srgb …)` en navegadores muy nuevos), nunca `#hex` ni nombres, así que
 * basta con sacar los números. Si no se puede leer, se asume transparente:
 * el fondo del modal entra igual, solo que sin degradado desde el del botón.
 */
function parseRgba(input: string): Rgba {
  const nums = input.match(/[\d.]+/g);
  if (!nums || nums.length < 3) return [0, 0, 0, 0];
  const [r, g, b, a] = nums.map(Number);
  return [r, g, b, a ?? 1];
}

/**
 * Mezcla dos colores. Es lo que hace que el fondo del botón se convierta en el
 * del modal en vez de cambiar de golpe: sin esto, un botón verde sólido daría
 * un parpadeo feo al volverse card casi blanca.
 */
export function mixColor(from: string, to: string, t: number): string {
  const a = parseRgba(from);
  const b = parseRgba(to);
  const at = a[3];
  const bt = b[3];
  const mix = (i: 0 | 1 | 2) => Math.round(a[i] + (b[i] - a[i]) * t);
  const alpha = at + (bt - at) * t;
  return `rgba(${mix(0)}, ${mix(1)}, ${mix(2)}, ${alpha.toFixed(3)})`;
}

export type AnchorX = "left" | "center" | "right";
export type AnchorY = "top" | "center" | "bottom";

export interface AnchorOptions {
  /** Separación entre el borde del origen y el del modal. */
  offset?: number;
  x?: AnchorX;
  y?: AnchorY;
  /** Margen mínimo contra el borde de la pantalla. */
  margin?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Dónde se planta el modal cuando crece desde su origen.
 *
 * Por defecto queda **centrado sobre el botón**, en los dos ejes: así el modal
 * se lee como el propio botón agrandándose en su sitio, no como otra cosa que
 * aparece al lado. Cuando el botón está pegado a un borde el centrado se
 * saldría de la pantalla, y ahí el recorte lo empuja hacia adentro: un botón
 * arriba a la derecha acaba con su esquina superior derecha en su sitio y el
 * modal creciendo hacia abajo y a la izquierda, sin cortarse.
 *
 * `x` / `y` fuerzan el lado cuando se quiere otra cosa (`"left"` pone el borde
 * izquierdo del modal a `offset` del izquierdo del botón, y así con el resto).
 */
export function anchoredPosition(
  origin: Rect,
  size: { width: number; height: number },
  options: AnchorOptions = {},
): { top: number; left: number } {
  const offset = options.offset ?? 16;
  const margin = options.margin ?? 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const originRight = origin.left + origin.width;
  const originBottom = origin.top + origin.height;

  const x: AnchorX = options.x ?? "center";
  const y: AnchorY = options.y ?? "center";

  let left: number;
  if (x === "center") left = origin.left + origin.width / 2 - size.width / 2;
  else if (x === "right") left = originRight + offset - size.width;
  else left = origin.left - offset;

  let top: number;
  if (y === "center") top = origin.top + origin.height / 2 - size.height / 2;
  else if (y === "bottom") top = originBottom + offset - size.height;
  else top = origin.top - offset;

  // Si el modal ya ocupa la pantalla, el margen estorba más de lo que ayuda.
  const edge = size.width >= vw - 2 || size.height >= vh - 2 ? 0 : margin;

  return {
    top: Math.round(clamp(top, edge, Math.max(edge, vh - size.height - edge))),
    left: Math.round(clamp(left, edge, Math.max(edge, vw - size.width - edge))),
  };
}

/* ── 6. Preferencias del sistema ──────────────────────────────────────────── */

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
