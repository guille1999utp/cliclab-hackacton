"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { useMediaQuery } from "@/lib/hooks";
import { cn } from "@/lib/cn";
import { ScrollFade, useScrollRail } from "./scroll-rail";
import {
  anchoredPosition,
  easeInOut,
  easeOut,
  easeSheet,
  easeWave,
  lastActivatedOrigin,
  linear,
  measureWords,
  mixColor,
  originSpot,
  MODAL_BLUR_PX,
  MODAL_BLUR_PX_EDGE,
  MODAL_CONTENT_SCALE,
  MODAL_PLAIN_DURATION,
  MODAL_PLAIN_SCALE,
  MODAL_TIMING,
  prefersReducedMotion,
  rectOf,
  runTracks,
  sameLabel,
  skinOf,
  spawnWordFlight,
  wordBoxOf,
  wordProgress,
  WORD_SHIFT_PX,
  type AnchorX,
  type AnchorY,
  type Rect,
  type Skin,
  type TitleFlight,
  type TrackRun,
  type Tracks,
  type WordBox,
} from "./modal-motion";

/**
 * Modal de SíEntró.
 *
 * Una sola pieza para las cuatro formas de abrirse — centrado, creciendo desde
 * el botón que lo abrió, a pantalla completa o como hoja inferior — y **sin
 * remontarse nunca** al cambiar de tamaño la ventana. Eso último es el motivo
 * de que no haya un `Dialog` y un `Drawer` separados: alternar entre dos
 * componentes al cruzar el breakpoint destruía el árbol y con él el foco y lo
 * que el usuario llevara escrito en el formulario.
 *
 * En reposo la posición la pone el CSS (salvo `origin`, que se ancla al botón).
 * Los estilos en línea solo existen mientras dura la animación y se retiran al
 * terminar, así que redimensionar, rotar el teléfono o abrir el teclado
 * reacomoda el modal solo, sin saltos y sin quedarse trabado a medio camino.
 *
 * El cómo se mueve está en `./modal-motion.ts`.
 */

/** `side`: panel pegado a la derecha, que entra deslizándose. */
export type ModalPresentation = "center" | "origin" | "fullscreen" | "sheet" | "side";
export type ModalSize = "mini" | "slim" | "default" | "wide" | "full";

/** `leaving` = cerrado para la feature, todavía en pantalla animándose. */
type Phase = "closed" | "open" | "leaving";

/**
 * En el servidor no hay layout que medir y `useLayoutEffect` avisaría por
 * consola en cada render de SSR.
 */
const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const SIZE_CLASS: Record<ModalSize, string> = {
  mini: "w-[min(15rem,calc(100vw-2rem))]",
  slim: "w-[min(25rem,calc(100vw-2rem))]",
  default: "w-[min(32rem,calc(100vw-2rem))]",
  wide: "w-[min(50rem,calc(100vw-2rem))]",
  full: "w-[calc(100vw-2rem)]",
};

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;

  /** Cómo se presenta en pantallas grandes. @default "center" */
  desktop?: Exclude<ModalPresentation, "sheet">;
  /** Cómo se presenta bajo `breakpoint`. @default "sheet" */
  mobile?: ModalPresentation;
  /** Ancho del breakpoint en px. @default 1024 */
  breakpoint?: number;

  /**
   * Elemento del que nace la expansión. Por defecto, el último botón que el
   * usuario pulsó — que es justo el que abrió el modal —, así que casi nunca
   * hace falta pasarlo.
   */
  from?: RefObject<HTMLElement | null> | HTMLElement | null;
  /**
   * Dónde se planta respecto al origen. Por defecto centrado sobre él en los
   * dos ejes (recortado hacia adentro si toca un borde de la pantalla).
   */
  anchor?: { x?: AnchorX; y?: AnchorY };
  /** Separación al origen cuando `anchor` fija un lado. @default 16 */
  offset?: number;

  size?: ModalSize;
  showCloseButton?: boolean;
  /** Algo pequeño a la derecha del título (un contador de pasos, un chip). */
  headerAside?: ReactNode;
  /**
   * Flecha ← junto al título (2026-10-04). Para un modal que se abrió desde
   * otro —«Más opciones» → Ajustes en el celular—: vuelve a donde estaba sin
   * cerrar todo y volver a empezar.
   */
  onBack?: () => void;
  /** Si `false`, no se cierra con Esc ni pulsando fuera. @default true */
  dismissible?: boolean;
  /**
   * Oculta el botón de origen mientras el modal está abierto.
   *
   * Por defecto solo cuando el modal se le pone encima (`origin`, `fullscreen`):
   * ahí verlo asomar por debajo delata el truco. En un modal centrado el botón
   * se queda a la vista, porque desaparecer algo en la otra punta de la
   * pantalla no se lee como un efecto, se lee como que se rompió.
   */
  hideOrigin?: boolean;

  /** Clases del contenedor. */
  contentClassName?: string;
  /** Clases del área scrollable. */
  bodyClassName?: string;
  /**
   * Barra de acciones anclada abajo. Queda **fuera** del área que hace scroll,
   * así que el botón principal está siempre a la vista por largo que sea el
   * formulario — que en el móvil es la diferencia entre poder continuar y tener
   * que descubrir que hay que bajar.
   */
  footer?: ReactNode;
  /** Clases de esa barra. */
  footerClassName?: string;
  /**
   * Clases del backdrop. Refuerza el oscurecimiento cuando el modal abre encima
   * de otro (el reloj sobre el modal de un gasto): con el `bg-black/25` por
   * defecto se pierde sobre una superficie ya clara.
   */
  backdropClassName?: string;
  /**
   * Sube el modal —velo incluido— por encima de otro modal ya abierto.
   *
   * Sin esto, un modal anidado (el reloj sobre el formulario del gasto, la
   * cuadrícula de íconos sobre el de la categoría) comparte la misma capa
   * `z-50` que su padre; y como el padre suele pintarse después, su velo queda
   * DEBAJO del panel del padre: ni lo oscurece ni recibe los clics de fuera, así
   * que ni hay contraste ni se puede cerrar tocando al lado. Con `elevated` el
   * velo se planta justo entre el padre y el hijo, que es donde tiene que estar.
   */
  elevated?: boolean;
  /**
   * Cierra en seco, sin el viaje de vuelta al botón.
   *
   * Por defecto el modal se encoge hasta el botón que lo abrió y el título
   * aterriza sobre su texto. Eso se lee bien cuando la pantalla de detrás sigue
   * siendo la misma; **cuando el mismo clic además NAVEGA**, el regreso se
   * termina de dibujar encima de la página nueva: durante un par de décimas se
   * ve una caja encogiéndose y unas palabras desvaneciéndose sobre un
   * formulario que no tiene nada que ver con ellas, y lo que parece es que la
   * pantalla nueva llegó con basura pegada.
   *
   * Se pone en el momento de cerrar, no en el montaje: el mismo modal se cierra
   * con animación cuando lo descartas (Esc, la X, un clic fuera) y en seco
   * cuando eliges una opción que te lleva a otra pantalla.
   */
  skipExit?: boolean;
}

/** Propiedades en línea que el motor escribe y que hay que limpiar al acabar. */
const SHELL_PROPS = [
  "position",
  "margin",
  // Tailwind v4 centra con la propiedad `translate`, no con `transform`, así
  // que hay que neutralizar y limpiar ambas o el modal aparece corrido media
  // caja hacia arriba y a la izquierda.
  "transform",
  "translate",
  "scale",
  "rotate",
  "top",
  "left",
  "right",
  "bottom",
  "width",
  "height",
  "max-width",
  "max-height",
  "min-width",
  "min-height",
  "overflow",
  "border-radius",
  "background-color",
  "will-change",
  "pointer-events",
  "opacity",
  "transition",
];

const SURFACE_PROPS = [
  "position",
  "top",
  "left",
  "width",
  "height",
  "transform",
  "transform-origin",
  "filter",
  "opacity",
  "will-change",
];

function clearInline(el: HTMLElement | null, props: readonly string[]) {
  if (!el) return;
  for (const prop of props) el.style.removeProperty(prop);
}

function resolveFrom(from: ModalProps["from"]): HTMLElement | null {
  if (!from) return null;
  if (from instanceof HTMLElement) return from;
  return from.current ?? null;
}

interface AnchorConfig {
  offset: number;
  anchor?: { x?: AnchorX; y?: AnchorY };
}

/** Lo que el motor necesita saber de las props en cada fotograma. */
interface Config extends AnchorConfig {
  presentation: ModalPresentation;
  hideOrigin?: boolean;
  from: ModalProps["from"];
  title: string;
  /** Ver `ModalProps.skipExit`. Se lee del espejo porque para cuando el cierre
   *  corre —o el padre desmonta el modal— la prop ya solo vive aquí. */
  skipExit?: boolean;
}

/** Solo se esconde el botón cuando el modal se le va a poner encima. */
function shouldHideOrigin(cfg: Config): boolean {
  return (
    cfg.hideOrigin ??
    (cfg.presentation === "origin" || cfg.presentation === "fullscreen")
  );
}

/**
 * Ancla el modal al botón de origen. Es la única presentación cuya posición de
 * reposo no la puede dar el CSS, así que estas tres líneas en línea se quedan
 * puestas y se recalculan al redimensionar.
 */
function placeAnchored(
  shell: HTMLElement,
  origin: OriginGeometry | null,
  { offset, anchor }: AnchorConfig,
) {
  if (!origin) return;
  shell.style.position = "fixed";
  shell.style.margin = "0";
  shell.style.transform = "none";
  shell.style.translate = "none";
  const { width, height } = rectOf(shell);
  const { top, left } = anchoredPosition(
    origin.rect,
    { width, height },
    { offset, ...anchor },
  );
  shell.style.top = `${top}px`;
  shell.style.left = `${left}px`;
  shell.style.right = "auto";
  shell.style.bottom = "auto";
}

/**
 * Mide algo del modal como si el motor no le hubiera puesto nada encima.
 *
 * Se quitan los estilos en línea, se lee, y se devuelven tal cual estaban. Todo
 * ocurre dentro de la misma tarea, así que el navegador no llega a pintar nada
 * intermedio: no hay parpadeo, solo dos recálculos de maquetación.
 *
 * Hace falta porque el tamaño final de un modal **no se sabe al abrirlo**. Casi
 * todos piden datos justo al abrirse, así que montan cortos —a veces solo el
 * título— y crecen unos cientos de milisegundos después.
 *
 * Que la lectura vaya en un `callback` no es adorno: a media animación la
 * superficie está encogida y desplazada, así que **cualquier** medida tomada
 * fuera de esta ventana sale con la deformación del fotograma encima. Es lo que
 * le pasaba al destino de las palabras del título.
 */
function measureAtRest<T>(
  shell: HTMLElement,
  surface: HTMLElement,
  cfg: Config,
  origin: OriginGeometry | null,
  read: () => T,
): T {
  const shellStyle = shell.getAttribute("style");
  const surfaceStyle = surface.getAttribute("style");

  clearInline(shell, SHELL_PROPS);
  clearInline(surface, SURFACE_PROPS);
  if (cfg.presentation === "origin") placeAnchored(shell, origin, cfg);
  const out = read();

  restoreStyle(shell, shellStyle);
  restoreStyle(surface, surfaceStyle);
  return out;
}

function restoreStyle(el: HTMLElement, style: string | null) {
  if (style === null) el.removeAttribute("style");
  else el.setAttribute("style", style);
}

/** ¿Ha cambiado lo bastante como para molestarse en corregir? */
function differs(a: Rect, b: Rect): boolean {
  return (
    Math.abs(a.width - b.width) > 1 ||
    Math.abs(a.height - b.height) > 1 ||
    Math.abs(a.top - b.top) > 1 ||
    Math.abs(a.left - b.left) > 1
  );
}

/** Cada cuántos fotogramas se comprueba si el contenido cambió de tamaño. */
const RESIZE_CHECK_EVERY = 6;

/** Panel lateral: aire contra el borde y cuánto tarda en entrar y en salir. */
const SIDE_GAP = 12;
const SIDE_IN = 520;
const SIDE_OUT = 340;

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  desktop = "center",
  mobile = "sheet",
  breakpoint = 1024,
  from,
  anchor,
  offset = 16,
  size = "default",
  showCloseButton = true,
  onBack,
  headerAside,
  dismissible = true,
  hideOrigin,
  contentClassName,
  bodyClassName,
  footer,
  footerClassName,
  backdropClassName,
  elevated = false,
  skipExit = false,
}: ModalProps) {
  const isMobile = useMediaQuery(`(max-width: ${breakpoint - 1}px)`);
  const presentation: ModalPresentation = isMobile ? mobile : desktop;

  // Un modal normal vive en `z-50`; uno anidado sube a `z-60` para que su velo
  // quede por encima del panel del modal que lo abrió (ver `elevated`).
  const layer = elevated ? "z-[160]" : "z-[150]";

  /**
   * Degradado sobre el cuerpo cuando queda contenido por debajo del borde. Es la
   * pista de que hay que seguir bajando: sin él, un formulario largo se corta
   * justo contra la barra de acciones y parece que ahí se acaba. Se difumina en
   * el color de la superficie, así que no se lee como un elemento encima que
   * tapa, sino como el propio contenido desvaneciéndose.
   */
  const { rail, ref: bodyScrollRef } = useScrollRail();

  /**
   * `open` es lo que quiere la feature; `phase` es lo que ve Base UI. Se
   * separan porque el modal tiene que seguir montado mientras dura la
   * animación de cierre: si Base UI mandara, desaparecería de golpe en cuanto
   * el padre pusiera `open` en `false`, sin importar quién lo cerró.
   *
   * Base UI sí sabe esperar animaciones de salida, pero solo cuando el cierre
   * nace de un evento suyo (Esc, clic fuera, botón de cerrar). Un `open={false}`
   * que llega desde la feature no pasa por ahí.
   */
  const [phase, setPhase] = useState<Phase>(open ? "open" : "closed");
  const [lastOpen, setLastOpen] = useState(open);

  if (lastOpen !== open) {
    setLastOpen(open);
    if (open) setPhase("open");
    else if (phase !== "closed") setPhase("leaving");
  }

  const present = phase !== "closed";

  const shellRef = useRef<HTMLDivElement | null>(null);
  /** El mismo nodo que `shellRef`, en estado, para poder reaccionar al montaje. */
  const [shellNode, setShellNode] = useState<HTMLDivElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef<HTMLElement | null>(null);
  /** Copia de la geometría del botón, por si desaparece (ver `originGeometry`). */
  const originGeoRef = useRef<OriginGeometry | null>(null);
  /** Los tres puntitos: a dónde volver si el origen era un menú ya cerrado. */
  const originFallbackRef = useRef<HTMLElement | null>(null);
  /** Las palabras del botón, para que el título sepa volver a ellas. */
  const originWordsRef = useRef<WordBox[]>([]);
  /**
   * Lo que decía el botón al abrir. Se guarda porque al cerrar hay que volver a
   * comprobar que sigue diciendo lo mismo que el título, y para entonces el
   * botón puede haber desaparecido (ver `originGeometry`).
   */
  const originLabelRef = useRef("");
  const closeRef = useRef<HTMLButtonElement | null>(null);
  /** Los `<span>` del título, para escalonarlos. */
  const wordsRef = useRef<HTMLElement[]>([]);
  /** El vuelo del texto del botón hasta el título, si procede. */
  const flightRef = useRef<TitleFlight | null>(null);
  const cancelRef = useRef<TrackRun | null>(null);
  /** Geometría de reposo, para que el cierre sepa de dónde encoge. */
  const restRef = useRef<Rect | null>(null);
  /** ¿La hoja está ahora mismo en la mano de alguien? */
  const draggingRef = useRef(false);

  // Un espejo de las props, para que el motor no se reconstruya en cada render.
  // Se sincroniza en un layout effect declarado ANTES que los del motor, así
  // que cuando la entrada lo lee ya está al día.
  const cfg = useRef<Config>({
    presentation,
    anchor,
    offset,
    hideOrigin,
    from,
    title,
    skipExit,
  });
  useIsoLayoutEffect(() => {
    cfg.current = { presentation, anchor, offset, hideOrigin, from, title, skipExit };
  });

  const stopAnimation = useCallback(() => {
    cancelRef.current?.cancel();
    cancelRef.current = null;
    // Las copias que vuelan se retiran pase lo que pase: si se quedan, el
    // título real sigue apagado y hay palabras sueltas flotando sobre la app.
    flightRef.current?.land();
    flightRef.current = null;
  }, []);

  /**
   * Red de seguridad de las animaciones.
   *
   * El motor corre sobre `requestAnimationFrame`, que el navegador congela
   * cuando la pestaña deja de ser visible. Si el usuario cierra el modal y se
   * cambia de pestaña justo ahí, el cierre se queda a medias: el modal no se
   * desmonta y el botón de origen se queda en `opacity: 0`. Este temporizador
   * —que sí corre en segundo plano— lo remata pasado el tiempo de la
   * animación. En el camino normal nunca llega a dispararse.
   */
  const fallbackRef = useRef<number | null>(null);

  const clearFallback = useCallback(() => {
    if (fallbackRef.current !== null) {
      window.clearTimeout(fallbackRef.current);
      fallbackRef.current = null;
    }
  }, []);

  const armFallback = useCallback(
    (ms: number, run: () => void) => {
      clearFallback();
      fallbackRef.current = window.setTimeout(() => {
        fallbackRef.current = null;
        run();
      }, ms);
    },
    [clearFallback],
  );

  /** Devuelve el modal a su estado de reposo: sin estilos en línea. */
  const settle = useCallback(() => {
    const shell = shellRef.current;
    clearInline(shell, SHELL_PROPS);
    clearInline(surfaceRef.current, SURFACE_PROPS);
    flightRef.current?.land();
    flightRef.current = null;
    clearWords(wordsRef.current);
    backdropRef.current?.style.removeProperty("opacity");
    if (shell && cfg.current.presentation === "origin") {
      placeAnchored(
        shell,
        originGeometry(originRef.current, originGeoRef.current),
        cfg.current,
      );
    }
    restRef.current = shell ? rectOf(shell) : null;
  }, []);

  /** Corta lo que haya en curso y planta el modal en su sitio definitivo. */
  const settleNow = useCallback(() => {
    stopAnimation();
    settle();
  }, [settle, stopAnimation]);

  /* ── El contenido cambió con el modal ya abierto ──────────────────────── */

  /**
   * La caja acompaña a su contenido en vez de saltar.
   *
   * Pasa constantemente: se avanza de paso en un formulario, llegan los datos
   * que se pidieron al abrir, se despliega un campo condicional. Hasta ahora el
   * modal se quedaba con el alto de antes y de pronto tenía el de después —el
   * salto más brusco que le quedaba, porque ocurre con el usuario mirando
   * fijamente el sitio donde ocurre.
   *
   * El destino se lee soltando la caja un instante: se quitan los estilos en
   * línea, se mide lo que el CSS dice que debería medir ahora y se vuelve al
   * alto de antes en el mismo fotograma. Como esto corre dentro del
   * `ResizeObserver` —después del layout y antes de pintar—, ese ida y vuelta
   * no llega a verse.
   */
  const reflow = useCallback(() => {
    const shell = shellRef.current;
    const before = restRef.current;
    // A media animación no: el bucle de entrada ya remide y corrige por su
    // cuenta, y el de salida está encogiendo la caja a propósito.
    // Y tampoco con el dedo encima: recolocar la hoja a media arrastrada se
    // siente como que se le escapa a uno de la mano.
    if (!shell || !before || cancelRef.current || draggingRef.current) return;
    const mode = cfg.current.presentation;
    // A pantalla completa o de lado, el alto lo manda la ventana, no el contenido.
    if (mode === "fullscreen" || mode === "side") return;

    settle();
    const after = restRef.current;
    if (!after) return;
    // En `origin` la caja se ancla al botón, así que crecer también la mueve:
    // sin animar el `top` el modal cambiaría de sitio de un fotograma a otro.
    const anchored = mode === "origin";
    const dh = Math.abs(after.height - before.height);
    const dt = anchored ? Math.abs(after.top - before.top) : 0;
    if (dh < 2 && dt < 2) return;
    if (prefersReducedMotion()) return;

    const tracks: Tracks = {
      height: {
        from: before.height,
        to: after.height,
        duration: MODAL_TIMING.reflow,
        ease: easeSheet,
      },
    };
    if (anchored) {
      tracks.top = {
        from: before.top,
        to: after.top,
        duration: MODAL_TIMING.reflow,
        ease: easeSheet,
      };
    }

    cancelRef.current = runTracks(
      tracks,
      (v) => {
        shell.style.height = `${v.height}px`;
        if (anchored) shell.style.top = `${v.top}px`;
      },
      () => {
        cancelRef.current = null;
        clearFallback();
        settle();
      },
    );
    armFallback(MODAL_TIMING.reflow + 300, settleNow);
  }, [armFallback, clearFallback, settle, settleNow]);

  /* ── Entrada ──────────────────────────────────────────────────────────── */

  const enter = useCallback(() => {
    const shell = shellRef.current;
    const surface = surfaceRef.current;
    if (!shell || !surface) return;
    stopAnimation();
    // Se limpia lo que hubiera en línea ANTES de medir nada.
    //
    // Si el modal se reabre mientras todavía se está cerrando, Base UI reutiliza
    // el mismo nodo y ese nodo viene con el tamaño y la posición a medio camino
    // del cierre. Midiéndolo así, esa caja encogida se tomaba como el destino:
    // el modal abría más pequeño y el título aterrizaba al lado de su sitio.
    clearInline(shell, SHELL_PROPS);
    clearInline(surface, SURFACE_PROPS);
    clearWords(wordsRef.current);
    backdropRef.current?.style.removeProperty("opacity");
    // Y arriba del todo. Si el modal se reabre mientras se cerraba, Base UI
    // reutiliza el nodo y con él el scroll a media altura que tuviera.
    const bodyEl = surface.querySelector<HTMLElement>("[data-modal-body]");
    if (bodyEl) bodyEl.scrollTop = 0;

    const mode = cfg.current.presentation;
    const hide = shouldHideOrigin(cfg.current);
    // El origen se resuelve aquí y no antes: en este punto el botón que
    // acaba de pulsarse sigue siendo el último accionado, y así las features
    // no tienen que pasar ninguna `ref`.
    // `from` explícito manda; si no, el último botón pulsado, que viene ya
    // medido desde su `pointerdown` (ver `lastActivatedOrigin`). Esa medida es
    // la que salva el caso del ítem de menú que se desmonta en el mismo clic.
    const explicit = resolveFrom(cfg.current.from);
    const activated = lastActivatedOrigin();
    // Un `from` explícito manda, siempre que siga en pantalla. Si no, el último
    // botón pulsado — o, cuando se pulsó dentro de un menú, el panel entero
    // (ver `originSpot`).
    const spot =
      explicit && isVisible(explicit)
        ? { el: explicit, rect: rectOf(explicit), skin: skinOf(explicit) }
        : activated
          ? originSpot(activated)
          : null;

    const origin = spot?.el ?? null;
    originRef.current = origin;
    originGeoRef.current = spot ? { rect: spot.rect, skin: spot.skin } : null;
    // El sitio al que volver cuando el origen sea un panel que ya no exista.
    originFallbackRef.current = explicit ? null : (activated?.trigger ?? null);
    const originGeo = originGeoRef.current;

    if (mode === "origin") placeAnchored(shell, originGeo, cfg.current);

    const final = rectOf(shell);
    restRef.current = final;

    if (prefersReducedMotion()) return;

    // ¿Dice el botón lo mismo que el modal? Entonces el texto no se desvanece:
    // viaja. Se mide antes de tocar nada — la opacidad no cambia los
    // rectángulos, pero esconder el botón sí lo haría.
    //
    // Esto va ANTES de repartir por presentaciones a propósito: el relevo del
    // texto es el mismo se abra el modal como se abra. Cuando vivía solo en la
    // rama del morph, en el móvil —donde el modal es una hoja— el título
    // aparecía de la nada mientras el botón seguía diciendo lo mismo.
    const originLabel = origin?.isConnected ? (origin.textContent ?? "") : "";
    originLabelRef.current = originLabel;

    const originWords: WordBox[] =
      origin && sameLabel(originLabel, cfg.current.title)
        ? measureWords(origin)
        : [];
    originWordsRef.current = originWords;

    // Al panel de un menú no se le toca la opacidad: se está cerrando solo, con
    // su propio desvanecido, y verlo difuminarse mientras el modal crece desde
    // él es justo el efecto que se busca. Apagarlo de golpe rompería el relevo.
    const bornFromPanel = !explicit && !!activated?.panel;

    // El destino de cada palabra se mide **antes** de congelar nada. Congelar
    // saca la superficie del flujo del contenedor y eso mueve el título unos
    // píxeles: midiendo después, las palabras aterrizaban al lado de su sitio
    // y el relevo con el título real daba un salto.
    const words = wordsRef.current;
    const flight = originWords.length
      ? spawnWordFlight(
          originWords,
          words.map(wordBoxOf),
          words,
          // Si el modal no tapa el botón —una hoja inferior lo deja arriba, a
          // la vista—, el botón vuelve en cuanto las palabras aterrizan. Si lo
          // tapa, se queda apartado hasta el cierre.
          hide ? undefined : () => revealOrigin(origin),
        )
      : null;
    flightRef.current = flight;
    // Si el texto vuela, el botón se aparta aunque el modal no se le ponga
    // encima: ver las palabras salir de un botón que sigue diciendo lo mismo se
    // lee como una copia, no como un movimiento.
    if ((hide || flight) && origin && !bornFromPanel) concealOrigin(origin);

    // Hoja inferior: no morphea, sube. Nacer de un botón que puede estar en
    // la otra punta de la pantalla se lee como un tirón, no como una hoja. El
    // texto sí hace el viaje entero, por encima de la hoja que sube.
    if (mode === "side") {
      cancelRef.current = runTracks(
        { x: { from: final.width + SIDE_GAP, to: 0, duration: SIDE_IN, ease: easeSheet } },
        (v) => {
          shell.style.translate = `${v.x}px 0`;
        },
        () => {
          cancelRef.current = null;
          clearFallback();
          settle();
        },
      );
      armFallback(SIDE_IN + 400, settleNow);
      return;
    }
    if (mode === "sheet") {
      cancelRef.current = runTracks(
        {
          y: { from: final.height, to: 0, duration: 450, ease: easeSheet },
          flight: { from: 0, to: 1, duration: 450, ease: linear },
        },
        (v) => {
          shell.style.translate = `0 ${v.y}px`;
          flight?.paint(v.flight);
        },
        () => {
          cancelRef.current = null;
          clearFallback();
          settle();
        },
      );
      armFallback(MODAL_TIMING.morph + 400, settleNow);
      return;
    }

    // Sin botón de origen (abierto por código, por teclado en otra pantalla…)
    // no hay de dónde crecer: aparición centrada y discreta.
    if (!originGeo) {
      cancelRef.current = plainEnter(shell, surface, () => {
        cancelRef.current = null;
        clearFallback();
        settle();
      });
      armFallback(MODAL_PLAIN_DURATION + 400, settleNow);
      return;
    }

    const start = originGeo.rect;
    const startSkin = originGeo.skin;
    const finalSkin = skinOf(shell);

    freezeSurface(surface, final);
    freezeShell(shell);

    // El radio tarda mucho más cuando el destino es de borde a borde: si se
    // cuadrara a la misma velocidad que el resto, las esquinas se perderían
    // en el primer tercio y el viaje se vería muerto.
    const edgeToEdge = mode === "fullscreen";

    const tracks: Tracks = {
      top: {
        from: start.top,
        to: final.top,
        duration: MODAL_TIMING.morph,
        ease: easeWave,
      },
      left: {
        from: start.left,
        to: final.left,
        duration: MODAL_TIMING.morph,
        ease: easeWave,
      },
      width: {
        from: start.width,
        to: final.width,
        duration: MODAL_TIMING.morph,
        ease: easeWave,
      },
      height: {
        from: start.height,
        to: final.height,
        duration: MODAL_TIMING.morph,
        ease: easeWave,
      },
      radius: {
        from: startSkin.radius,
        to: finalSkin.radius,
        duration: edgeToEdge
          ? MODAL_TIMING.radiusEdgeToEdge
          : MODAL_TIMING.skin,
        ease: edgeToEdge ? easeInOut : easeWave,
      },
      skin: { from: 0, to: 1, duration: MODAL_TIMING.skin, ease: easeWave },
      scale: {
        from: MODAL_CONTENT_SCALE,
        to: 1,
        duration: MODAL_TIMING.morph,
        ease: easeWave,
      },
      blur: {
        from: edgeToEdge ? MODAL_BLUR_PX_EDGE : MODAL_BLUR_PX,
        to: 0,
        duration: MODAL_TIMING.morph,
        ease: easeWave,
      },
      fade: {
        from: 0,
        to: 1,
        duration: MODAL_TIMING.morph * 0.65,
        ease: easeOut,
      },
      // Lineal a propósito: la curva la pone `wordProgress` por palabra.
      words: { from: 0, to: 1, duration: MODAL_TIMING.morph, ease: linear },
    };

    // El destino puede cambiar a media animación: casi todos los modales piden
    // datos al abrirse y crecen cuando llegan. `target` es mutable justo por
    // eso, y se corrige desde el propio bucle (ver más abajo).
    const target = { rect: final };
    let run: TrackRun | null = null;
    let frames = 0;

    // Aviso barato de que el contenido cambió: si lo que hay dentro del cuerpo
    // crece, su `scrollHeight` lo delata con una sola lectura por fotograma.
    // Sin esto habría que remedir el modal entero cada pocos fotogramas y la
    // corrección llegaba unos cien milisegundos tarde — los justos para que se
    // viera el contenido recortado.
    const body = surface.querySelector<HTMLElement>("[data-modal-body]");
    let lastScroll = body?.scrollHeight ?? 0;

    /** Si el modal ya no mide lo mismo, se apunta al tamaño nuevo. */
    const recheck = () => {
      if (!run) return;
      // La caja y el destino de las palabras se leen **en la misma ventana de
      // reposo**. Midiendo el título por fuera salía con el encogido y el
      // desplazamiento del fotograma encima, así que las palabras se iban a un
      // punto que no era el suyo y se quedaban ahí hasta que el título real
      // aparecía de golpe. Solo se notaba la primera vez que se abría cada
      // modal: es la única en que el contenido llega tarde y hay que corregir.
      const next = measureAtRest(
        shell,
        surface,
        cfg.current,
        originGeo,
        () => ({
          rect: rectOf(shell),
          words: words.map(wordBoxOf),
        }),
      );
      if (!differs(next.rect, target.rect)) return;
      target.rect = next.rect;
      restRef.current = next.rect;
      // La superficie se vuelve a clavar al tamaño bueno; si no, el contenido
      // se queda recortado dentro de una caja con la medida de antes — que es
      // exactamente el modal "a medio abrir".
      freezeSurface(surface, next.rect);
      flight?.retarget(next.words);
      run.retarget({
        top: next.rect.top,
        left: next.rect.left,
        width: next.rect.width,
        height: next.rect.height,
      });
    };

    run = runTracks(
      tracks,
      (v) => {
        paintShell(shell, v, startSkin.background, finalSkin.background);
        paintSurface(surface, v, target.rect);
        if (flight) flight.paint(v.words);
        else paintWords(wordsRef.current, v.words);
        frames += 1;
        const scroll = body?.scrollHeight ?? 0;
        if (scroll !== lastScroll) {
          lastScroll = scroll;
          recheck();
        } else if (frames % RESIZE_CHECK_EVERY === 0) {
          // Red de seguridad para lo que crece sin tocar el cuerpo: una
          // cabecera que pasa a dos líneas, un pie que aparece…
          recheck();
        }
      },
      () => {
        cancelRef.current = null;
        clearFallback();
        settle();
      },
    );
    cancelRef.current = run;
    armFallback(MODAL_TIMING.morph + 400, settleNow);
  }, [armFallback, clearFallback, settle, settleNow, stopAnimation]);

  /* ── Salida ───────────────────────────────────────────────────────────── */

  const leave = useCallback(() => {
    const shell = shellRef.current;
    const surface = surfaceRef.current;
    stopAnimation();

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearFallback();
      stopAnimation();
      revealOrigin(originRef.current);
      setPhase("closed");
    };

    if (!shell || !surface || prefersReducedMotion() || cfg.current.skipExit) {
      finish();
      return;
    }

    const exitOrigin = originGeometry(
      originRef.current,
      originGeoRef.current,
      originFallbackRef.current,
    );

    // Se decide antes de montar el vuelo, porque montarlo también esconde el
    // botón y entonces ya no se sabría si estaba escondido de antes.
    const handoffEl = concealedOrigin(originRef.current);

    // Antes de congelar nada: congelar saca la superficie del flujo y mueve el
    // título unos píxeles, igual que al abrir.
    const back = exitOrigin
      ? buildReturnFlight(
          wordsRef.current,
          originRef.current,
          originWordsRef.current,
          originLabelRef.current,
          cfg.current.title,
        )
      : null;
    flightRef.current = back;

    cancelRef.current = runExit(
      {
        shell,
        surface,
        close: closeRef.current,
        words: wordsRef.current,
        flight: back,
        backdrop: backdropRef.current,
        presentation: cfg.current.presentation,
        origin: exitOrigin,
        originEl: handoffEl,
        rest: restRef.current ?? rectOf(shell),
      },
      finish,
    );
    armFallback(MODAL_TIMING.exit + 400, finish);
  }, [armFallback, clearFallback, stopAnimation]);

  /* ── Ciclo de vida ────────────────────────────────────────────────────── */

  // La entrada va en un *layout* effect: corre con el modal ya en el DOM y en
  // su sitio definitivo, pero antes de que el navegador pinte. Ahí es donde se
  // mide el destino y se coloca el fotograma cero sobre el botón — un frame
  // más tarde y se vería el modal ya montado antes de empezar a crecer.
  //
  // Depende de `shellNode` y no solo de `phase` porque Base UI no monta el
  // popup en el mismo commit en que se abre: mirando solo la fase, esto corría
  // con la `ref` todavía vacía y no se animaba nada.
  useIsoLayoutEffect(() => {
    if (phase === "open" && shellNode) enter();
  }, [phase, shellNode, enter]);

  useIsoLayoutEffect(() => {
    if (phase === "leaving") leave();
  }, [phase, leave]);

  // Al cambiar de forma (rotar, redimensionar, cruzar el breakpoint) se
  // descarta cualquier animación en curso y se recoloca al instante. Animar
  // ese salto sería peor: el usuario está arrastrando el borde de la ventana y
  // lo que espera es que el modal ya esté donde toca.
  const prevPresentation = useRef(presentation);
  useEffect(() => {
    const changed = prevPresentation.current !== presentation;
    prevPresentation.current = presentation;
    // Solo cuando la forma cambia de verdad. Sin esta guarda, el efecto
    // correría también al abrir y mataría la animación de entrada.
    if (!changed || phase !== "open") return;
    stopAnimation();
    settle();
  }, [presentation, phase, settle, stopAnimation]);

  useEffect(() => {
    if (!present) return;
    const onResize = () => {
      if (cancelRef.current) return; // a media animación no se toca nada
      settle();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [present, settle]);

  // El modal también cambia de tamaño solo: los datos que pidió al abrirse
  // llegan tarde, se avanza de paso, se despliega un campo. Si eso pasa ya en
  // reposo la animación no se entera —ya terminó—, así que el ajuste lo lleva
  // `reflow`: la caja acompaña al contenido y, en `origin`, se vuelve a anclar
  // sobre la marcha en vez de quedarse con la altura de antes.
  useEffect(() => {
    const shell = shellNode;
    if (!shell || phase !== "open" || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => reflow());
    observer.observe(shell);
    return () => observer.disconnect();
  }, [shellNode, phase, reflow]);

  // Desmontaje. Puede llegar por dos vías muy distintas:
  //
  // 1. El cierre normal terminó y `phase` pasó a "closed" — aquí ya no queda
  //    nada en pantalla y esto no hace nada.
  // 2. El padre borró el modal de golpe (`{abierto ? <Modal/> : null}`). En ese
  //    caso el modal SÍ está en pantalla y no ha habido animación de salida:
  //    hay que despedirlo con un clon y devolver el botón, o se quedaría
  //    invisible para siempre.
  useIsoLayoutEffect(() => {
    return () => {
      stopAnimation();
      clearFallback();
      const shell = shellRef.current;
      const origin = originRef.current;
      if (!shell?.isConnected || prefersReducedMotion() || cfg.current.skipExit) {
        revealOrigin(origin);
        return;
      }
      spawnExitGhost({
        shell,
        backdrop: backdropRef.current,
        presentation: cfg.current.presentation,
        origin: originGeometry(
          origin,
          originGeoRef.current,
          originFallbackRef.current,
        ),
        originEl: origin,
        originWords: originWordsRef.current,
        originLabel: originLabelRef.current,
        title: cfg.current.title,
        rest: restRef.current ?? rectOf(shell),
      });
    };
  }, [clearFallback, stopAnimation]);

  /* ── Arrastre de la hoja ──────────────────────────────────────────────── */

  const drag = useSheetDrag({
    enabled: present && presentation === "sheet" && dismissible,
    shellRef,
    backdropRef,
    draggingRef,
    onDismiss: () => onOpenChange(false),
  });

  /* ── Render ───────────────────────────────────────────────────────────── */

  const setShell = useCallback((node: HTMLDivElement | null) => {
    shellRef.current = node;
    setShellNode(node);
  }, []);

  const isSheet = presentation === "sheet";
  const isFull = presentation === "fullscreen";
  const isSide = presentation === "side";

  return (
    <BaseDialog.Root
      open={present}
      onOpenChange={(next) => {
        if (!next) onOpenChange(false);
      }}
      disablePointerDismissal={!dismissible}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          ref={backdropRef}
          // Base UI apaga el backdrop de un diálogo ANIDADO (`enabled: forceRender
          // || !nested`): deja solo el del padre. Por eso el velo del reloj/íconos
          // no se veía por más oscuro que se pusiera. Con `forceRender` sí se pinta
          // el propio —y, subido a `z-60` por `elevated`, queda por encima del
          // modal de fondo: lo oscurece y recibe los clics de fuera. Siempre
          // activo: una hoja abierta sobre una pantalla completa o un panel
          // lateral también debe oscurecer y desenfocar lo de atrás.
          forceRender
          className={cn(
            "fixed inset-0 min-h-dvh bg-black/25 backdrop-blur-[2px]",
            layer,
            "transition-opacity duration-300 ease-out data-starting-style:opacity-0",
            "supports-[-webkit-touch-callout:none]:absolute",
            backdropClassName,
          )}
        />
        <BaseDialog.Popup
          ref={setShell}
          // El foco entra en el modal, no en su primer campo.
          //
          // Base UI lleva el foco al primer elemento tabulable (salvo si se abrió
          // con el dedo), y el navegador lo trae a la vista: en un modal más alto
          // que la pantalla eso lo abre **ya desplazado**, con el título y la
          // información que uno venía a leer por encima del borde. En "Cambiar
          // rol" el foco caía en el select y se saltaba entera la tarjeta del rol
          // actual, que es justo lo que hay que ver para decidir.
          //
          // Enfocar el panel es además lo que un lector de pantalla necesita para
          // anunciar el diálogo, y evita que el teclado del teléfono salte solo.
          // Se llega al primer campo con un Tab.
          initialFocus={shellRef}
          // **El panel no se desplaza nunca** (2026-10-04). Es `overflow-hidden`,
          // y eso NO impide que el navegador lo desplace por código: al enfocar
          // algo cuya caja de referencia es el panel y no el cuerpo que hace
          // scroll —el `<input type="file">` escondido (`sr-only`, absoluto) de
          // la zona de soltar archivos—, Chrome corría el panel entero 375 px
          // para «traerlo a la vista»: la hoja quedaba en blanco con el botón
          // del pie pegado arriba. Lo que se desplaza es el cuerpo; el panel,
          // si alguien lo mueve, vuelve a 0 antes de pintar.
          onScroll={(e) => {
            if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
          }}
          // **Un modal es un panel flotante**, igual que un menú.
          //
          // `modal-motion` mide, en cada `pointerdown`, de qué caja nace el
          // próximo modal; y cuando se pulsa dentro de un panel toma el panel
          // entero, no el ítem. Ahí solo entraban `[role=menu]`, `[role=listbox]`
          // y compañía — un diálogo de Base UI no es ninguno de esos.
          //
          // Sin esta marca, un modal abierto desde dentro de otro nacía de la
          // **fila** que se pulsó, y al cerrarse volvía a ella: una fila que para
          // entonces ya no existe, porque el modal de origen se cerró en el
          // mismo clic. Se veía exactamente así — el título volando a un punto
          // que no está en ninguna parte. Con la marca nace del panel y vuelve a
          // él (o a su disparador), que es lo que hacía el menú de antes.
          data-modal-panel=""
          className={cn(
            "fixed flex flex-col bg-card text-ink shadow-raised outline-none",
            layer,
            // `overflow-hidden` no es cosmético: es lo que recorta el contenido
            // mientras la caja crece, y sin él se vería el modal entero
            // desbordando un contenedor del tamaño de un botón.
            "overflow-hidden",
            isSheet &&
              "inset-x-0 bottom-0 max-h-[88dvh] w-full rounded-t-4xl pt-3",
            isFull && "inset-0 h-dvh w-screen max-h-none rounded-none",
            isSide && "inset-y-3 right-3 w-[min(31rem,calc(100vw-1.5rem))] rounded-4xl",
            !isSheet &&
              !isFull &&
              !isSide && [
                "max-h-[min(85dvh,44rem)] rounded-4xl",
                SIZE_CLASS[size],
                // También en `origin`: si no hubiera botón del que nacer
                // (abierto por código), el modal se queda centrado en vez de
                // aparecer pegado a una esquina. Cuando sí lo hay,
                // `placeAnchored` pisa esto con top/left en línea.
                "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
              ],
            contentClassName,
          )}
        >
          {/* `relative` para que la X se ancle aquí dentro y no al contenedor:
              si vive fuera, el desenfoque y el desvanecido del cierre no la
              alcanzan y se queda nítida sobre una caja ya vacía. */}
          <div
            ref={surfaceRef}
            className="relative flex min-h-0 flex-1 flex-col"
          >
            {showCloseButton && !isSheet ? (
              <BaseDialog.Close
                ref={closeRef}
                aria-label="Cerrar"
                className="absolute top-4 right-4 z-10 flex size-9 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface-alt hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
              >
                <HugeiconsIcon
                  icon={Cancel01Icon}
                  className="size-5"
                  strokeWidth={2.2}
                />
              </BaseDialog.Close>
            ) : null}

            {isSheet ? (
              <span
                aria-hidden
                className="mx-auto mb-2 h-1.5 w-10 shrink-0 rounded-full bg-field/20"
                {...drag.handleProps}
              />
            ) : null}

            <div
              className={cn(
                "flex shrink-0 flex-col gap-1 px-5 pb-3 md:px-6",
                isSheet ? "pt-2" : "pt-6 pr-14",
              )}
              {...drag.handleProps}
            >
              <div className="flex items-center gap-1.5">
                {onBack ? (
                  <button
                    type="button"
                    onClick={onBack}
                    // La cabecera es la manija para arrastrar la hoja: sin esto
                    // el toque arrancaba un arrastre y la flecha no respondía.
                    onPointerDown={(e) => e.stopPropagation()}
                    aria-label="Volver"
                    title="Volver"
                    className="-ml-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-pine transition-colors hover:bg-field/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} className="size-5" strokeWidth={2.4} />
                  </button>
                ) : null}
                {/* Con `onBack`, el título también vuelve (Kevin): es el blanco más
                    grande junto a la flecha. El teclado entra por la flecha. */}
                <BaseDialog.Title
                  className={cn(
                    "font-display text-[1.75rem] leading-tight font-normal tracking-[-0.02em] text-ink md:text-3xl",
                    onBack && "cursor-pointer select-none hover:text-pine",
                  )}
                  onClick={onBack}
                  onPointerDown={onBack ? (e) => e.stopPropagation() : undefined}
                >
                  <SplitWords text={title} wordsRef={wordsRef} />
                </BaseDialog.Title>
                {headerAside ? (
                  <div className="ml-auto shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                    {headerAside}
                  </div>
                ) : null}
              </div>
              {description ? (
                <BaseDialog.Description className="text-[13px] leading-snug text-ink-soft md:text-sm">
                  {description}
                </BaseDialog.Description>
              ) : null}
            </div>

            {/* `relative` para colgar de aquí el degradado de scroll: se ancla
                al borde inferior del cuerpo, que es justo donde empieza la barra
                de acciones (o el borde del modal si no hay barra). */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div
                data-modal-body
                ref={bodyScrollRef}
                className={cn(
                  // `flex-1`: el cuerpo se queda con el sitio que sobre, así la
                  // barra de acciones está siempre pegada al borde de abajo — no
                  // flotando a media caja cuando el modal es más alto que su
                  // contenido (a pantalla completa, o mientras encoge).
                  "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-1",
                  // Con barra de acciones el aire de abajo lo pone ella; aquí solo
                  // queda el que separa el contenido de la línea.
                  footer
                    ? "pb-4"
                    : isSheet
                      ? "pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
                      : "pb-6",
                  bodyClassName,
                )}
              >
                {children}
              </div>

              {/* Solo aparece mientras de verdad queda algo por debajo (lo
                  gobierna `rail.hasMore`): al llegar al final se apaga solo y no
                  deja el último renglón medio borrado sin motivo. */}
              <ScrollFade rail={rail} className="from-card" />
            </div>

            {footer ? (
              <div
                className={cn(
                  "relative shrink-0 bg-card px-6 pt-4",
                  // La línea no va de punta a punta.
                  //
                  // Pegada a los bordes parte el modal en dos cajas y se lee
                  // como el borde de otro panel encajado abajo. Recogida al
                  // mismo aire que el contenido (`inset-x-6` = `px-6`), separa
                  // sin cortar: es la misma raya que ya separa las secciones
                  // dentro del cuerpo.
                  //
                  // Va en un pseudoelemento y no en `border-t` porque el borde
                  // ocupa sitio en la caja y desplazaría el pie un píxel
                  // respecto al cuerpo.
                  "before:absolute before:inset-x-6 before:top-0 before:h-px ",
                  // La franja del gesto de inicio del teléfono se come el
                  // borde inferior; en hoja y a pantalla completa el botón
                  // acaba justo ahí.
                  isSheet || isFull
                    ? "pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"
                    : "pb-5",
                  footerClassName,
                )}
              >
                {footer}
              </div>
            ) : null}
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

/* ── El título, palabra a palabra ───────────────────────────────────────── */

/**
 * Parte el título en palabras para que se acomoden una tras otra mientras la
 * caja crece, en vez de llegar de una pieza.
 *
 * Es la diferencia entre un panel que aparece y un panel que *se está armando*:
 * cuando el modal viene de un botón pequeño, el título casi siempre cambia de
 * tamaño y de número de líneas, y ver las palabras encontrar su sitio es justo
 * lo que vende que el texto viajó hasta ahí.
 *
 * Se separa por palabras y no por letras a propósito: los lectores de pantalla
 * leen bien varios `<span>` con espacios reales entre ellos, pero letra a letra
 * deletrean. Y visualmente, a este tamaño, no se nota la diferencia.
 */
function SplitWords({
  text,
  wordsRef,
}: {
  text: string;
  wordsRef: RefObject<HTMLElement[]>;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, i) => (
        <span
          // El texto es fijo mientras el modal está abierto; el índice basta.
          key={`${word}-${i}`}
          ref={(node) => {
            if (node) wordsRef.current[i] = node;
          }}
          data-modal-word
          className="inline-block"
        >
          {word}
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </>
  );
}

/**
 * El vuelo de vuelta: del título al texto del botón.
 *
 * Sin esto, al cerrar el contenido simplemente se desvanecía y el último
 * fotograma era una caja del color del botón, vacía, hasta que el modal se
 * desmontaba y el botón real reaparecía de golpe. El texto no volvía a ningún
 * sitio: se apagaba.
 */
function buildReturnFlight(
  words: HTMLElement[],
  origin: HTMLElement | null,
  saved: WordBox[],
  label: string,
  title: string,
): TitleFlight | null {
  if (!words.length) return null;
  // El botón tiene que seguir diciendo lo mismo que el título — el mismo filtro
  // que en la apertura, que aquí faltaba.
  //
  // Sin él bastaba con que coincidiera el NÚMERO de palabras, y eso pasa
  // constantemente: «Invitar miembro» salía volando hacia «Invitar persona» y
  // por el camino se veían las dos encimadas, con letras distintas cruzándose a
  // destiempo. Ese amasijo ilegible es lo que asomaba al final de cada cierre —
  // solo al cerrar, porque al abrir esta comprobación sí estaba.
  //
  // También cubre el modal de varios pasos: si el título cambió mientras estaba
  // abierto ya no es el texto que salió del botón, así que no vuelve a él.
  const alive = origin?.isConnected ?? false;
  if (!sameLabel(alive ? (origin?.textContent ?? "") : label, title)) {
    return null;
  }
  // Se remide si el botón sigue ahí —puede haberse movido con el scroll—; si ya
  // no está, sirve la medida que se guardó al abrir.
  const live = alive && origin ? measureWords(origin) : [];
  const to = live.length === words.length ? live : saved;
  if (to.length !== words.length) return null;
  const flight = spawnWordFlight(words.map(wordBoxOf), to, words);
  // Mientras las palabras van por el aire el botón se aparta, o se verían dos
  // veces las mismas: la copia volando y el botón diciendo ya lo mismo. Todos
  // los caminos de cierre lo devuelven al terminar, así que reaparece justo
  // cuando la copia se retira y el relevo no se ve.
  if (flight && origin?.isConnected) concealOrigin(origin);
  return flight;
}

/** Coloca las palabras según un progreso global de 0 a 1. */
function paintWords(words: HTMLElement[], t: number) {
  const total = words.length;
  for (let i = 0; i < total; i += 1) {
    const el = words[i];
    if (!el) continue;
    const p = wordProgress(i, total, t);
    el.style.translate = `0 ${((1 - p) * WORD_SHIFT_PX).toFixed(2)}px`;
    el.style.opacity = p.toFixed(3);
  }
}

function clearWords(words: HTMLElement[]) {
  for (const el of words) {
    if (!el) continue;
    el.style.removeProperty("translate");
    el.style.removeProperty("opacity");
  }
}

/* ── Pintado de un fotograma ────────────────────────────────────────────── */

function freezeShell(shell: HTMLElement) {
  shell.style.position = "fixed";
  shell.style.margin = "0";
  shell.style.transform = "none";
  shell.style.translate = "none";
  shell.style.scale = "none";
  shell.style.rotate = "none";
  shell.style.right = "auto";
  shell.style.bottom = "auto";
  shell.style.maxWidth = "none";
  shell.style.maxHeight = "none";
  shell.style.minWidth = "0";
  shell.style.minHeight = "0";
  shell.style.overflow = "hidden";
  shell.style.willChange = "top, left, width, height, border-radius";
}

/**
 * Saca el contenido del flujo y lo clava a su tamaño final. Si se quedara en
 * flujo normal, al encoger la caja el texto se re-maquetaría en cada
 * fotograma: las líneas saltarían de sitio y se vería como una página cargando,
 * no como un panel abriéndose.
 */
function freezeSurface(surface: HTMLElement, final: Rect) {
  surface.style.position = "absolute";
  surface.style.top = "0";
  surface.style.left = "0";
  surface.style.width = `${final.width}px`;
  surface.style.height = `${final.height}px`;
  surface.style.transformOrigin = "center center";
  surface.style.willChange = "transform, filter, opacity";
}

function paintShell(
  shell: HTMLElement,
  v: Record<string, number>,
  fromBg: string,
  toBg: string,
) {
  shell.style.top = `${v.top}px`;
  shell.style.left = `${v.left}px`;
  shell.style.width = `${v.width}px`;
  shell.style.height = `${v.height}px`;
  shell.style.borderRadius = `${v.radius}px`;
  shell.style.backgroundColor = mixColor(fromBg, toBg, v.skin);
}

function paintSurface(
  surface: HTMLElement,
  v: Record<string, number>,
  final: Rect,
) {
  // El contenido se mantiene centrado en la caja *actual*, no en la final: por
  // eso parece que sale de dentro del botón en vez de aparecer pegado a una
  // esquina y deslizarse.
  const tx = (v.width - final.width) / 2;
  const ty = (v.height - final.height) / 2;
  surface.style.transform = `translate(${tx}px, ${ty}px) scale(${v.scale})`;
  surface.style.filter = v.blur > 0.05 ? `blur(${v.blur}px)` : "none";
  surface.style.opacity = String(v.fade);
}

function plainEnter(
  shell: HTMLElement,
  surface: HTMLElement,
  onDone: () => void,
): TrackRun {
  // Se anima la propiedad `scale`, no `transform`: el centrado lo pone
  // Tailwind con `translate`, y pisarlo con un `transform` propio descolocaría
  // el modal media caja.
  return runTracks(
    {
      scale: {
        from: MODAL_PLAIN_SCALE,
        to: 1,
        duration: MODAL_PLAIN_DURATION,
        ease: easeOut,
      },
      fade: { from: 0, to: 1, duration: MODAL_PLAIN_DURATION, ease: easeOut },
      blur: {
        from: MODAL_BLUR_PX / 2,
        to: 0,
        duration: MODAL_PLAIN_DURATION,
        ease: easeOut,
      },
    },
    (v) => {
      shell.style.scale = String(v.scale);
      shell.style.opacity = String(v.fade);
      surface.style.filter = v.blur > 0.05 ? `blur(${v.blur}px)` : "none";
    },
    onDone,
  );
}

/* ── Salida ─────────────────────────────────────────────────────────────── */

function concealOrigin(el: HTMLElement) {
  el.style.transition = "opacity 160ms ease";
  el.style.opacity = "0";
  el.style.pointerEvents = "none";
}

/**
 * Devuelve el botón de origen a la vida. Es idempotente y se llama desde todos
 * los caminos de cierre —incluido el desmontaje— porque dejarlo en `opacity: 0`
 * lo borra de la pantalla para siempre: no hay nadie después que lo arregle.
 */
function revealOrigin(el: HTMLElement | null) {
  if (!el) return;
  el.style.removeProperty("opacity");
  el.style.removeProperty("pointer-events");
  el.style.removeProperty("transition");
  el.style.removeProperty("filter");
}

/**
 * El botón al que se le puede hacer el relevo del final: solo si fuimos
 * nosotros quienes lo escondimos.
 *
 * Encender uno que nunca se apagó lo haría parpadear —se pondría a cero para
 * volver—, y ese es justo el caso del botón de los tres puntitos cuando el
 * modal nació de un menú: sigue en pantalla, tan visible como siempre.
 */
function concealedOrigin(el: HTMLElement | null): HTMLElement | null {
  return el && isVisible(el) && el.style.opacity === "0" ? el : null;
}

/**
 * Dónde estaba y qué aspecto tenía el botón del que nació el modal.
 *
 * Se guarda una copia al abrir porque el botón puede dejar de existir: muchos
 * modales se abren desde un ítem de menú, y el menú se cierra —y se desmonta—
 * en el mismo clic. Sin esta copia, al cerrar no habría a dónde volver y el
 * modal se apagaba en el centro en vez de regresar a su sitio.
 */
export interface OriginGeometry {
  rect: Rect;
  skin: Skin;
}

/** Está en el DOM y ocupa sitio. Basta `isConnected` para saber lo primero. */
function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/**
 * A dónde vuelve el modal al cerrarse, en orden de preferencia.
 *
 * 1. El elemento del que nació, si sigue en pantalla — se mide ahora, no antes,
 *    por si se movió (scroll, cambio de tamaño).
 * 2. Si ya no está, el `fallback`. Este es el caso del menú: el modal nació del
 *    panel de los tres puntitos y ese panel se cerró al abrirse el modal, así
 *    que su hueco ya no es un sitio, es aire. Encogerse hasta desaparecer ahí
 *    se ve exactamente como lo que es: el modal apagándose en la nada. El
 *    `fallback` son los tres puntitos, que siguen donde siempre.
 * 3. Y si tampoco, la medida guardada — mejor volver a un sitio viejo que a
 *    ninguno.
 */
function originGeometry(
  el: HTMLElement | null,
  saved: OriginGeometry | null,
  fallback: HTMLElement | null = null,
): OriginGeometry | null {
  if (el && isVisible(el)) return { rect: rectOf(el), skin: skinOf(el) };
  if (fallback && isVisible(fallback)) {
    return { rect: rectOf(fallback), skin: skinOf(fallback) };
  }
  return saved;
}

interface ExitScene {
  shell: HTMLElement;
  surface: HTMLElement;
  close: HTMLElement | null;
  words: HTMLElement[];
  /** El regreso del texto al botón, si el botón dice lo mismo. */
  flight: TitleFlight | null;
  backdrop: HTMLElement | null;
  presentation: ModalPresentation;
  origin: OriginGeometry | null;
  /** El botón real, para devolvérselo al usuario sin corte (ver `handoff`). */
  originEl: HTMLElement | null;
  rest: Rect;
}

/**
 * El relevo final entre la caja y el botón real.
 *
 * Al llegar, la caja tiene ya la forma y el color del botón pero está vacía: su
 * contenido se fue en `exitContent`. Si se retira de golpe, el texto del botón
 * aparece de un fotograma a otro. Así que en el último tramo se cruzan — la
 * caja se apaga mientras el botón entra desde un poco de desenfoque.
 *
 * Solo cuando el texto NO vuela. Si vuela, las copias aterrizan sobre el botón
 * y ya hacen ese relevo ellas; encender además el botón por debajo mostraría el
 * mismo texto dos veces mientras las palabras terminan de llegar.
 */
function handOverToOrigin(
  shell: HTMLElement,
  origin: HTMLElement | null,
  t: number,
) {
  shell.style.opacity = String(1 - t);
  if (!origin) return;
  // La transición que dejó `concealOrigin` iría a rebufo de lo que se escribe
  // aquí en cada fotograma, y el botón llegaría tarde a su propia entrada.
  origin.style.transition = "none";
  origin.style.opacity = String(t);
  const blur = (1 - t) * MODAL_TIMING.exitHandoffBlur;
  origin.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
}

/** El cierre completo. */
function runExit(scene: ExitScene, done: () => void): TrackRun {
  const {
    shell,
    surface,
    close,
    words,
    flight,
    backdrop,
    presentation,
    origin,
    originEl,
    rest,
  } = scene;

  // El vuelo se retira SIEMPRE al terminar, gane quien gane la carrera. Las
  // copias viven en una capa suelta colgada del `body`: nadie más las limpia, y
  // si se quedan ahí el texto se ve amontonado sobre la app para siempre.
  const onDone = () => {
    flight?.land();
    done();
  };

  // La X se va la primera y rápido. Vive dentro del contenido, así que ya
  // hereda el desenfoque y el encogido; esto solo adelanta su desaparición
  // para que no quede flotando nítida sobre una caja que ya se está cerrando.
  const fadeClose = (v: number) => {
    if (close) close.style.opacity = String(v);
  };

  // Nada pulsable mientras se va.
  shell.style.pointerEvents = "none";

  if (presentation === "sheet") {
    // Si se llegó aquí soltando un arrastre, la hoja ya va por la mitad.
    // Arrancar de cero la haría saltar hacia arriba antes de bajar.
    const dragged = parseFloat(shell.style.translate.split(" ")[1] ?? "") || 0;
    const remaining = Math.max(0, rest.height - dragged);
    const duration = Math.max(
      160,
      Math.round(380 * (rest.height > 0 ? remaining / rest.height : 1)),
    );
    return runTracks(
      {
        y: { from: dragged, to: rest.height, duration, ease: easeSheet },
        dim: {
          from: rest.height > 0 ? 1 - dragged / rest.height : 1,
          to: 0,
          duration,
          ease: easeSheet,
        },
        // El texto también vuelve al botón desde una hoja: la hoja baja y el
        // título se despega de ella para aterrizar arriba, en su sitio. Sin
        // vuelo no se toca el título: la hoja se va de una pieza, que es como
        // se espera que baje.
        flight: { from: 0, to: 1, duration, ease: linear },
      },
      (v) => {
        shell.style.translate = `0 ${v.y}px`;
        if (backdrop) backdrop.style.opacity = String(v.dim);
        flight?.paint(v.flight);
      },
      onDone,
    );
  }

  if (presentation === "side") {
    flight?.land();
    return runTracks(
      {
        x: { from: 0, to: rest.width + SIDE_GAP, duration: SIDE_OUT, ease: easeSheet },
        dim: { from: 1, to: 0, duration: SIDE_OUT, ease: easeOut },
      },
      (v) => {
        shell.style.translate = `${v.x}px 0`;
        if (backdrop) backdrop.style.opacity = String(v.dim);
      },
      onDone,
    );
  }

  const restSkin = skinOf(shell);

  // Sin sitio al que volver: se apaga donde está. Tampoco aquí hay recorrido,
  // y unas copias nítidas sobre un modal que se desvanece cantan mucho.
  if (!origin) {
    flight?.land();
    return runTracks(
      {
        scale: {
          from: 1,
          to: MODAL_PLAIN_SCALE,
          duration: MODAL_PLAIN_DURATION,
          ease: easeOut,
        },
        fade: { from: 1, to: 0, duration: MODAL_PLAIN_DURATION, ease: easeOut },
        dim: { from: 1, to: 0, duration: MODAL_PLAIN_DURATION, ease: easeOut },
        closeFade: { from: 1, to: 0, duration: 150, ease: easeOut },
      },
      (v) => {
        shell.style.scale = String(v.scale);
        shell.style.opacity = String(v.fade);
        fadeClose(v.closeFade);
        if (backdrop) backdrop.style.opacity = String(v.dim);
      },
      onDone,
    );
  }

  const target = origin.rect;
  const targetSkin = origin.skin;

  freezeSurface(surface, rest);
  freezeShell(shell);
  shell.style.pointerEvents = "none";

  // El mismo viaje de vuelta, con la misma curva "ola" de la apertura: la caja
  // vuelve a ser el botón. Lo único que cambia respecto a abrir es que dura un
  // poco menos y que la piel del botón se recupera al final en vez de al
  // principio (ver `MODAL_TIMING.exitSkinDelay`).
  const edgeToEdge = presentation === "fullscreen";
  return runTracks(
    {
      top: {
        from: rest.top,
        to: target.top,
        duration: MODAL_TIMING.exit,
        ease: easeWave,
      },
      left: {
        from: rest.left,
        to: target.left,
        duration: MODAL_TIMING.exit,
        ease: easeWave,
      },
      width: {
        from: rest.width,
        to: target.width,
        duration: MODAL_TIMING.exit,
        ease: easeWave,
      },
      height: {
        from: rest.height,
        to: target.height,
        duration: MODAL_TIMING.exit,
        ease: easeWave,
      },
      // El radio va CON la caja, no detrás de ella.
      //
      // Desde pantalla completa el modal parte de radio 0, y la curva "ola" lo
      // despega de los bordes en los primeros 150ms — a la mitad del cierre ya
      // es una cajita del tamaño del botón. Con el retraso de la piel las
      // esquinas seguían cuadradas durante todo ese viaje y se redondeaban
      // después, con la caja ya parada en su sitio: un rectángulo encogiendo y
      // un remate tardío, que es justo lo que se veía roto.
      //
      // Montado sobre la misma curva y el mismo tiempo que la geometría, la
      // esquina se enrolla al ritmo al que la caja se despega del borde. Es la
      // vuelta exacta de cómo se abrió: al abrir el radio se desenrolla lento
      // (`radiusEdgeToEdge`) y las esquinas aguantan redondas casi todo el
      // viaje; al cerrar vuelven en cuanto hay borde que redondear.
      //
      // En el resto de presentaciones el radio de reposo ya se parece al del
      // botón, así que ahí sigue viniendo al final, junto con el fondo.
      radius: edgeToEdge
        ? {
            from: restSkin.radius,
            to: targetSkin.radius,
            duration: MODAL_TIMING.exit,
            ease: easeWave,
          }
        : {
            from: restSkin.radius,
            to: targetSkin.radius,
            duration: MODAL_TIMING.exitSkin,
            delay: MODAL_TIMING.exitSkinDelay,
            ease: easeWave,
          },
      skin: {
        from: 0,
        to: 1,
        duration: MODAL_TIMING.exitSkin,
        delay: MODAL_TIMING.exitSkinDelay,
        ease: easeWave,
      },
      scale: {
        from: 1,
        to: MODAL_CONTENT_SCALE,
        duration: MODAL_TIMING.exit,
        ease: easeWave,
      },
      blur: {
        from: 0,
        to: edgeToEdge ? MODAL_BLUR_PX_EDGE : MODAL_BLUR_PX,
        duration: MODAL_TIMING.exit,
        ease: easeWave,
      },
      fade: {
        from: 1,
        to: 0,
        duration: MODAL_TIMING.exitContent,
        delay: MODAL_TIMING.exitContentDelay,
        ease: easeOut,
      },
      dim: { from: 1, to: 0, duration: MODAL_TIMING.exit, ease: easeOut },
      closeFade: {
        from: 1,
        to: 0,
        duration: MODAL_TIMING.exitClose,
        ease: easeOut,
      },
      // Al revés que al abrir: la última palabra es la primera en irse.
      words: {
        from: 1,
        to: 0,
        duration: MODAL_TIMING.exitContent,
        delay: MODAL_TIMING.exitContentDelay,
        ease: linear,
      },
      // El regreso del texto acompaña a la caja de principio a fin: tiene que
      // aterrizar en el botón justo cuando la caja se convierte en botón.
      flight: { from: 0, to: 1, duration: MODAL_TIMING.exit, ease: linear },
      // El relevo del final, ya con la caja encima del botón.
      handoff: {
        from: 0,
        to: 1,
        duration: MODAL_TIMING.exitHandoff,
        delay: Math.max(0, MODAL_TIMING.exit - MODAL_TIMING.exitHandoff),
        ease: easeOut,
      },
    },
    (v) => {
      paintShell(shell, v, restSkin.background, targetSkin.background);
      paintSurface(surface, v, rest);
      if (flight) flight.paint(v.flight);
      else {
        paintWords(words, v.words);
        handOverToOrigin(shell, originEl, v.handoff);
      }
      fadeClose(v.closeFade);
      if (backdrop) backdrop.style.opacity = String(v.dim);
    },
    onDone,
  );
}

/**
 * Despedida cuando el padre desmonta el modal en vez de cerrarlo.
 *
 * Muchas features montan el modal condicionalmente (`{abierto ? <Modal/> : null}`)
 * y le pasan `open` fijo en `true`. En ese patrón React borra el componente de
 * golpe: no hay ningún `open: true → false` que observar y la animación de
 * cierre nunca llegaría a existir.
 *
 * Así que en el desmontaje se clona lo que hay en pantalla, se cuelga del
 * `body` y se anima ese clon con el mismo cierre de siempre. El clon es HTML
 * inerte, que es justo lo que hace falta: durante el cierre no hay nada que
 * pulsar. Cuando termina, se retira solo y el botón vuelve.
 */
function spawnExitGhost(
  scene: Omit<ExitScene, "surface" | "close" | "words" | "flight"> & {
    /** Las palabras del botón medidas al abrir, para el regreso del texto. */
    originWords: WordBox[];
    /** Lo que decía el botón al abrir, y el título de ahora: ver `buildReturnFlight`. */
    originLabel: string;
    title: string;
  },
) {
  const {
    shell,
    backdrop,
    presentation,
    origin,
    originEl,
    originWords,
    originLabel,
    title,
    rest,
  } = scene;
  // Igual que en el cierre normal: solo se le hace el relevo al botón si fuimos
  // nosotros quienes lo apagamos. Se mira antes de montar el vuelo de vuelta,
  // que también lo apaga.
  const handoffEl = concealedOrigin(originEl);

  const ghost = shell.cloneNode(true) as HTMLElement;
  const ghostSurface = ghost.firstElementChild as HTMLElement | null;
  if (!ghostSurface) {
    revealOrigin(originEl);
    return;
  }

  // El clon es una foto, no un diálogo: sin `inert` seguiría siendo un
  // `role="dialog"` con los mismos `id` de los campos que el original, y
  // durante medio segundo habría dos árboles de accesibilidad iguales y
  // elementos enfocables fantasma con los que se puede tabular.
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  ghost.removeAttribute("role");
  ghost.removeAttribute("id");
  for (const el of ghost.querySelectorAll("[id]")) el.removeAttribute("id");

  Object.assign(ghost.style, {
    position: "fixed",
    margin: "0",
    top: `${rest.top}px`,
    left: `${rest.left}px`,
    right: "auto",
    bottom: "auto",
    width: `${rest.width}px`,
    height: `${rest.height}px`,
    maxWidth: "none",
    maxHeight: "none",
    transform: "none",
    translate: "none",
    scale: "none",
    pointerEvents: "none",
  });
  const skin = skinOf(shell);
  ghost.style.borderRadius = `${skin.radius}px`;
  ghost.style.backgroundColor = skin.background;

  let ghostBackdrop: HTMLElement | null = null;
  if (backdrop) {
    ghostBackdrop = backdrop.cloneNode(false) as HTMLElement;
    ghostBackdrop.inert = true;
    ghostBackdrop.setAttribute("aria-hidden", "true");
    ghostBackdrop.style.pointerEvents = "none";
    document.body.appendChild(ghostBackdrop);
  }
  document.body.appendChild(ghost);

  // Las palabras clonadas: el texto vuelve al botón también por este camino,
  // que es el que usan los modales que el padre desmonta de golpe.
  const ghostWords = [
    ...ghostSurface.querySelectorAll<HTMLElement>("[data-modal-word]"),
  ];

  // Misma condición que en el cierre normal: sin sitio al que volver no hay
  // recorrido que darle al texto. Sin esta guarda el vuelo se montaba igual y
  // nadie lo pintaba ni lo retiraba, así que las copias se quedaban clavadas en
  // la esquina superior izquierda de la pantalla para siempre.
  const back = origin
    ? buildReturnFlight(ghostWords, originEl, originWords, originLabel, title)
    : null;

  runExit(
    {
      shell: ghost,
      surface: ghostSurface,
      close: ghostSurface.querySelector<HTMLElement>("[aria-label='Cerrar']"),
      words: ghostWords,
      flight: back,
      backdrop: ghostBackdrop,
      presentation,
      origin,
      originEl: handoffEl,
      rest,
    },
    () => {
      ghost.remove();
      ghostBackdrop?.remove();
      revealOrigin(originEl);
    },
  );

  // Cinturón y tirantes: pase lo que pase con la animación, el botón vuelve y
  // la capa del texto se retira. Este temporizador corre aunque la pestaña
  // pase a segundo plano y congele los `requestAnimationFrame`.
  window.setTimeout(() => {
    back?.land();
    ghost.remove();
    ghostBackdrop?.remove();
    revealOrigin(originEl);
  }, MODAL_TIMING.exit + 400);
}

/* ── Arrastre para cerrar ───────────────────────────────────────────────── */

interface SheetDragOptions {
  enabled: boolean;
  shellRef: RefObject<HTMLDivElement | null>;
  backdropRef: RefObject<HTMLDivElement | null>;
  onDismiss: () => void;
  /** Se alza mientras el dedo tiene la hoja: nadie más debe tocarla entonces. */
  draggingRef: RefObject<boolean>;
}

/**
 * Arrastrar la hoja hacia abajo para cerrarla. Se agarra por la cabecera y el
 * tirador — no por el cuerpo — para no pelearse con el scroll del contenido,
 * que es de donde salen los cierres accidentales.
 *
 * Cierra si el gesto pasa de un cuarto de la altura **o** si se suelta rápido:
 * un flick corto también cuenta, que es lo que uno espera de una hoja.
 */
function useSheetDrag({
  enabled,
  shellRef,
  backdropRef,
  onDismiss,
  draggingRef,
}: SheetDragOptions) {
  const state = useRef({ dragging: false, startY: 0, y: 0, at: 0, id: -1 });

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || event.button !== 0) return;
    const shell = shellRef.current;
    if (!shell) return;
    state.current = {
      dragging: true,
      startY: event.clientY,
      y: 0,
      at: event.timeStamp,
      id: event.pointerId,
    };
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    shell.style.transition = "none";
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const s = state.current;
    if (!s.dragging || event.pointerId !== s.id) return;
    const shell = shellRef.current;
    if (!shell) return;
    const raw = event.clientY - s.startY;
    // Hacia arriba casi no cede: la hoja ya está arriba del todo.
    s.y = raw < 0 ? raw / 6 : raw;
    shell.style.translate = `0 ${s.y}px`;
    const backdrop = backdropRef.current;
    if (backdrop) {
      const progress = Math.min(1, Math.max(0, s.y / shell.offsetHeight));
      backdrop.style.opacity = String(1 - progress);
    }
  };

  const end = (event: ReactPointerEvent<HTMLElement>) => {
    const s = state.current;
    if (!s.dragging || event.pointerId !== s.id) return;
    s.dragging = false;
    draggingRef.current = false;
    const shell = shellRef.current;
    if (!shell) return;

    const elapsed = Math.max(1, event.timeStamp - s.at);
    const velocity = s.y / elapsed; // px/ms
    const far = s.y > shell.offsetHeight * 0.25;
    const flick = velocity > 0.5 && s.y > 40;

    if (far || flick) {
      onDismiss();
      return;
    }

    // Vuelve a su sitio.
    const back = s.y;
    runTracks(
      {
        y: { from: back, to: 0, duration: 320, ease: easeSheet },
        dim: {
          from: Math.min(1, Math.max(0, 1 - back / shell.offsetHeight)),
          to: 1,
          duration: 320,
          ease: easeSheet,
        },
      },
      (v) => {
        shell.style.translate = `0 ${v.y}px`;
        const backdrop = backdropRef.current;
        if (backdrop) backdrop.style.opacity = String(v.dim);
      },
      () => {
        shell.style.removeProperty("translate");
        shell.style.removeProperty("transition");
        backdropRef.current?.style.removeProperty("opacity");
      },
    );
  };

  return {
    handleProps: enabled
      ? {
          onPointerDown,
          onPointerMove,
          onPointerUp: end,
          onPointerCancel: end,
          style: { touchAction: "none" as const, cursor: "grab" as const },
        }
      : undefined,
  };
}
