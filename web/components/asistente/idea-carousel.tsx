"use client";

import { Alert02Icon, BankIcon, Calendar03Icon, ChartColumnIcon, Clock01Icon, CoinsDollarIcon, MoneyReceive02Icon, TableIcon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, type FocusEvent, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const IDEAS = [
  { icon: MoneyReceive02Icon, short: "¿Cómo voy hoy?", text: "¿Cuánto he vendido hoy y cómo voy frente a ayer?" },
  { icon: ChartColumnIcon, short: "Gráfica de la semana", text: "Muéstrame una gráfica de lo que entró cada día en los últimos 7 días" },
  { icon: Alert02Icon, short: "¿Qué no ha entrado?", text: "¿Qué pagos de hoy no han entrado y cuántos sospechosos tengo?" },
  { icon: UserGroupIcon, short: "¿Quién me paga más?", text: "¿Quiénes son las personas que más me han pagado este mes?" },
  { icon: TableIcon, short: "Excel del mes", text: "Hazme una hoja con los pagos de este mes" },
  { icon: Clock01Icon, short: "¿A qué hora vendo más?", text: "¿A qué horas vendo más? Muéstramelo en una gráfica con los últimos 30 días" },
  { icon: BankIcon, short: "¿Por qué banco entra más?", text: "¿Por cuál banco me entra más plata este mes? Muéstrame una gráfica" },
  { icon: Calendar03Icon, short: "Mi mejor día", text: "¿Cuál ha sido mi mejor día de ventas del mes y cuánto entró?" },
  { icon: ChartColumnIcon, short: "Esta semana o la pasada", text: "Compara lo que entró esta semana con la semana pasada" },
  { icon: MoneyReceive02Icon, short: "Mis pagos más grandes", text: "¿Cuáles son los 5 pagos más grandes de este mes?" },
  { icon: CoinsDollarIcon, short: "Anotar un efectivo", text: "Quiero registrar un ingreso en efectivo" },
  { icon: Alert02Icon, short: "¿Me han hecho trampa?", text: "¿Qué comprobantes sospechosos me han mostrado este mes y por qué lo son?" },
];

/** Píxeles por segundo cuando va solo. */
const CRUISE = -32;
const MAX_FLING = 3200;
/** Segundos que tarda en acercarse a la velocidad que toca: frenar es más corto que volver de un impulso. */
const BRAKE = 0.22;
const SETTLE = 0.55;
/** Antes de esto es un toque, no un arrastre. */
const DRAG_FROM = 6;

/**
 * Preguntas en fila infinita. Va despacio hacia la izquierda, se frena con el cursor encima y
 * se puede lanzar hacia cualquier lado: el impulso se gasta y vuelve a su paso.
 */
export function IdeaCarousel({ disabled, onPick }: { disabled: boolean; onPick: (text: string) => void }) {
  const still = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const motionState = useRef({ x: 0, v: CRUISE, loop: 1, hover: false, focus: false, down: null as null | { id: number; from: number; last: number }, drag: false, moved: false, trail: [] as { t: number; x: number }[] });

  useEffect(() => {
    const el = track.current;
    const view = el?.parentElement;
    if (!el || !view) return;
    const s = motionState.current;
    const measure = () => { s.loop = el.firstElementChild?.getBoundingClientRect().width || 1; };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(el.firstElementChild!);

    // Con trackpad también se empuja de lado, sin que el navegador se devuelva de página.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      s.x -= e.deltaX;
      s.v = 0;
    };
    view.addEventListener("wheel", onWheel, { passive: false });

    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!s.drag) {
        const rest = s.hover || s.focus || s.down || still;
        const target = rest ? 0 : CRUISE;
        const ease = rest && Math.abs(s.v) <= Math.abs(CRUISE) * 1.5 ? BRAKE : SETTLE;
        s.v += (target - s.v) * (1 - Math.exp(-dt / ease));
        if (rest && Math.abs(s.v) < 0.5) s.v = 0;
        s.x += s.v * dt;
      }
      s.x = ((s.x % s.loop) - s.loop) % s.loop;
      el.style.transform = `translate3d(${s.x}px,0,0)`;
      frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.removeEventListener("wheel", onWheel);
    };
  }, [still]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const s = motionState.current;
    s.down = { id: e.pointerId, from: e.clientX, last: e.clientX };
    s.moved = false;
    s.trail = [{ t: e.timeStamp, x: e.clientX }];
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const s = motionState.current;
    if (!s.down || s.down.id !== e.pointerId) return;
    if (!s.drag) {
      if (Math.abs(e.clientX - s.down.from) < DRAG_FROM) return;
      s.drag = s.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.drag = "";
    }
    s.x += e.clientX - s.down.last;
    s.down.last = e.clientX;
    s.trail = [...s.trail.filter((p) => e.timeStamp - p.t < 90), { t: e.timeStamp, x: e.clientX }];
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const s = motionState.current;
    if (!s.down || s.down.id !== e.pointerId) return;
    if (s.drag) {
      // Si lo dejó quieto antes de soltar, no sale disparado.
      const recent = s.trail.filter((p) => e.timeStamp - p.t < 90);
      const first = recent[0];
      const speed = first && e.timeStamp > first.t ? ((s.down.last - first.x) / (e.timeStamp - first.t)) * 1000 : 0;
      s.v = Math.max(-MAX_FLING, Math.min(MAX_FLING, speed));
    }
    s.down = null;
    s.drag = false;
    delete e.currentTarget.dataset.drag;
  }
  /** Con el teclado se detiene y trae a la vista la pregunta enfocada. */
  function focus(e: FocusEvent<HTMLDivElement>) {
    if (!e.target.matches(":focus-visible")) return;
    const s = motionState.current;
    s.focus = true;
    const chip = e.target.getBoundingClientRect();
    const view = e.currentTarget.getBoundingClientRect();
    s.v = 0;
    s.x += view.left + (view.width - chip.width) / 2 - chip.left;
  }

  return (
    <div
      role="group"
      aria-label="Preguntas sugeridas"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") motionState.current.hover = true; }}
      onPointerLeave={() => { motionState.current.hover = false; if (!motionState.current.drag) motionState.current.down = null; }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onFocus={focus}
      onBlur={() => { motionState.current.focus = false; }}
      onClickCapture={(e) => { if (motionState.current.moved) { e.preventDefault(); e.stopPropagation(); motionState.current.moved = false; } }}
      className="-mx-4 -my-1.5 cursor-grab touch-pan-y overflow-clip py-1.5 select-none [mask-image:linear-gradient(to_right,transparent,black_3.5rem,black_calc(100%-3.5rem),transparent)] data-drag:cursor-grabbing data-drag:[&_button]:pointer-events-none sm:mx-0 sm:[mask-image:linear-gradient(to_right,transparent,black_5.5rem,black_calc(100%-5.5rem),transparent)]"
    >
      <div ref={track} className="flex w-max will-change-transform">
        {/* La segunda fila es copia: tapa el hueco mientras la primera da la vuelta. */}
        {[false, true].map((copy) => (
          <ul key={String(copy)} aria-hidden={copy || undefined} className="flex shrink-0 gap-2 pr-2">
            {IDEAS.map((idea) => (
              <li key={idea.short}>
                <Button variant="soft" tabIndex={copy ? -1 : undefined} disabled={disabled} onClick={() => onPick(idea.text)} className="px-4 whitespace-nowrap"><Icon icon={idea.icon} className="size-4.5" /> {idea.short}</Button>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
