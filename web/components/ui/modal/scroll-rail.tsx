"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Una barra de desplazamiento que **siempre se ve**.
 *
 * En iOS las barras nativas son flotantes: aparecen mientras se arrastra y se
 * esconden. En una lista que se corta justo debajo del borde eso significa que
 * quien no arrastre nunca llega a saber que hay más — y en el menú del móvil,
 * ahí abajo están Equipo, Configuración e Integraciones. `scrollbar-width` no
 * ayuda: iOS no la dibuja aunque se pida, y `::-webkit-scrollbar` tampoco
 * aparece en el móvil.
 *
 * Así que se dibuja a mano, con la medida real del contenido, y **solo cuando
 * de verdad sobra contenido**: una barra permanente sobre una lista que cabe
 * entera es ruido, y además mentiría.
 *
 * El hook devuelve un **ref de función**, no recibe un `RefObject`. Es lo que
 * hace que funcione dentro de un panel que se abre y se cierra: con un
 * `RefObject` el efecto corre una sola vez, al montar el componente, y ahí la
 * lista todavía no existe (el menú está cerrado) — se salía por el `if (!el)` y
 * la barra no aparecía jamás. React llama a este ref en cuanto el nodo entra en
 * el DOM y otra vez, con `null`, cuando sale.
 *
 * ```tsx
 * const { rail, ref } = useScrollRail();
 *
 * <div className="relative">
 *   <div ref={ref} className="h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">…</div>
 *   <ScrollRail rail={rail} />
 * </div>
 * ```
 */
export interface Rail {
  /** El contenido desborda: hay algo que desplazar. */
  visible: boolean;
  /** Alto del pulgar, de 0 a 1 respecto a la altura visible. */
  size: number;
  /** Distancia desde arriba, de 0 a 1. */
  offset: number;
  /** Queda contenido por debajo del borde inferior (aún no se llegó al final). */
  hasMore: boolean;
}

const SIN_BARRA: Rail = { visible: false, size: 0, offset: 0, hasMore: false };
/** Por debajo de esto, "hay más contenido" es ruido de redondeo. */
const HOLGURA_PX = 4;
/** Un pulgar más corto que esto no se ve; mejor mentir un poco en el tamaño. */
const PULGAR_MIN = 0.14;

/** Medio píxel sobre una barra de 200px: por debajo de esto no hay nada que ver. */
function igual(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.002;
}

export function useScrollRail(): {
  rail: Rail;
  ref: (node: HTMLElement | null) => void;
} {
  const [nodo, setNodo] = useState<HTMLElement | null>(null);
  const [rail, setRail] = useState<Rail>(SIN_BARRA);

  useEffect(() => {
    // Sin lista montada no hay nada que medir (el borrado lo hace el propio ref
    // al soltar el nodo, no este efecto: tocar el estado aquí encadena pintadas).
    if (!nodo) return;
    const el = nodo;

    const medir = () => {
      const { scrollHeight, clientHeight, scrollTop } = el;
      if (scrollHeight - clientHeight <= HOLGURA_PX) {
        setRail((antes) => (antes.visible ? SIN_BARRA : antes));
        return;
      }
      const size = Math.max(clientHeight / scrollHeight, PULGAR_MIN);
      // Con el pulgar agrandado al mínimo le queda menos recorrido: repartir
      // sobre `1 - size` es lo que lo deja tocando el borde justo al final y no
      // asomando por fuera.
      const maximo = scrollHeight - clientHeight;
      const offset = maximo > 0 ? (scrollTop / maximo) * (1 - size) : 0;
      const hasMore = maximo - scrollTop > HOLGURA_PX;
      // Solo si de verdad cambió. Devolver un objeto nuevo en cada medida
      // repinta, y repintar puede mover el DOM que se está observando: el
      // observador vuelve a medir y no se para nunca.
      setRail((antes) =>
        antes.visible &&
        antes.hasMore === hasMore &&
        igual(antes.size, size) &&
        igual(antes.offset, offset)
          ? antes
          : { visible: true, size, offset, hasMore },
      );
    };

    el.addEventListener("scroll", medir, { passive: true });

    // La primera medida la da el propio observador al empezar a observar, así
    // que no hace falta llamarla aquí — y así no se toca el estado en el efecto.
    const observer = new ResizeObserver(medir);
    const observarTodo = () => {
      observer.disconnect();
      observer.observe(el);
      // También los hijos: el contenedor no cambia de tamaño (es el que
      // desborda), así que lo único que avisa de que ahora sobra —o ya no— es
      // que crezca lo de dentro.
      for (const hijo of el.children) observer.observe(hijo);
    };
    observarTodo();

    // Y cuando cambian las filas, no su tamaño. En este menú pasa: las
    // entradas dependen de los permisos, que llegan después. Sin esto, la
    // primera medida —tomada sobre una lista más corta— se quedaba puesta y la
    // barra no aparecía nunca.
    const mutaciones = new MutationObserver(() => {
      observarTodo();
      medir();
    });
    mutaciones.observe(el, { childList: true, subtree: true });

    return () => {
      el.removeEventListener("scroll", medir);
      observer.disconnect();
      mutaciones.disconnect();
    };
  }, [nodo]);

  // Estable entre pintadas: si cambiara de identidad, React soltaría y volvería
  // a coger el nodo en cada una. Al soltarlo (React llama con `null` cuando la
  // lista sale del DOM) se borra la barra aquí mismo, para que el menú no vuelva
  // a abrirse con la medida vieja puesta.
  const ref = useCallback((node: HTMLElement | null) => {
    setNodo(node);
    if (!node) setRail(SIN_BARRA);
  }, []);

  return { rail, ref };
}

export function ScrollRail({
  rail,
  className,
}: {
  rail: Rail;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-scroll-rail
      className={cn(
        "pointer-events-none absolute inset-y-1 right-1 w-1.5 rounded-full bg-ink/8 transition-opacity duration-200",
        className,
      )}
      style={{ opacity: rail.visible ? 1 : 0 }}
    >
      <div
        data-scroll-thumb
        className="absolute inset-x-0 rounded-full bg-ink/30"
        style={{
          height: `${rail.size * 100}%`,
          top: `${rail.offset * 100}%`,
        }}
      />
    </div>
  );
}

/**
 * El velo que difumina el final de una lista que sigue. Va junto al `ScrollRail`
 * y aparece **solo mientras queda algo por debajo**: si se deja fijo, al llegar
 * al final la última opción se ve medio borrada sin motivo y parece que todavía
 * hubiera más.
 *
 * `from-*` tiene que ser el color del contenedor para que el degradado no se
 * note como una banda.
 */
export function ScrollFade({
  rail,
  className,
}: {
  rail: Rail;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t to-transparent transition-opacity duration-200",
        className,
      )}
      style={{ opacity: rail.hasMore ? 1 : 0 }}
    />
  );
}
