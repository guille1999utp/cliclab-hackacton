"use client";

import { CheckmarkCircle02Icon, Mail01Icon, Message01Icon, Notification03Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { useEffect, useRef, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { lengthAtY, moveTo, sampleTramo, smoothSegments, type Loop, type Pt } from "@/lib/motion/trail-path";
import { ReceiptSample } from "./receipt-sample";

/** A qué altura de la pantalla (0 arriba, 1 abajo) va la punta de la línea. */
const HEAD = 0.66;

const STEPS: { title: string; text: string; tilt: number; art: ReactNode }[] = [
  {
    title: "Tu cliente muestra el comprobante",
    text: "Se ve perfecto. Igual que uno falso.",
    tilt: -5,
    art: <ReceiptSample className="w-72" />,
  },
  {
    title: "El cajero manda la foto",
    text: "Al WhatsApp de siempre. No instala nada ni ve tu cuenta del banco.",
    tilt: 4,
    art: (
      <div className="w-72 rounded-panel bg-indigo p-6 text-paper shadow-raised">
        <Icon icon={WhatsappIcon} className="size-12 text-lime" strokeWidth={1.5} />
        <p className="mt-10 ml-auto w-fit rounded-[1.35rem] rounded-br-md bg-lime px-4 py-3 text-lg font-medium text-ink">¿Ya le puedo entregar?</p>
      </div>
    ),
  },
  {
    title: "Buscamos el aviso de tu banco",
    text: "En el correo, el SMS o la notificación que ya te llega cuando te consignan.",
    tilt: -3,
    art: (
      <div className="grid w-[19rem] gap-2.5 sm:w-80">
        <Notice icon={Mail01Icon} title="Correo del banco" text="Recibiste $38.500" className="-translate-x-2" />
        <Notice icon={Message01Icon} title="SMS" text="Te consignaron $52.000" className="translate-x-3" />
        <Notice icon={Notification03Icon} title="Notificación" text="Luisa te envió $14.000" />
      </div>
    ),
  },
  {
    title: "El bot te contesta",
    text: "Si el banco se demora, vuelve a escribir solo cuando la plata entre.",
    tilt: 5,
    art: (
      <div className="w-72 rounded-panel bg-lime p-6 shadow-raised">
        <span className="grid size-14 place-items-center rounded-full bg-ink text-lime">
          <Icon icon={CheckmarkCircle02Icon} className="size-8" />
        </span>
        <p className="mt-8 font-display text-3xl leading-[1.02] font-semibold tracking-tight">Pago verificado</p>
        <p className="mt-2">$38.500 de Carlos Pérez</p>
      </div>
    ),
  },
];

/**
 * El recorrido de un pago. Una línea se dibuja con el scroll y lleva la moneda
 * del logo en la punta; cada paso aparece cuando la moneda lo alcanza, y al
 * final cae en la ranura. Subir deshace todo en orden. La ruta se arma con las
 * posiciones reales, así que sirve a cualquier ancho. Con movimiento reducido
 * se ve todo puesto desde el principio.
 */
export function PaymentTrail({ id }: { id: string }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });
      cleanup = startTrail(section, gsap, ScrollTrigger);
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return (
    <section ref={root} id={id} className="relative scroll-mt-4 overflow-x-clip">
      <svg data-svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path data-ghost stroke="var(--color-indigo)" strokeOpacity="0.1" />
        <path data-line stroke="var(--color-indigo)" style={{ visibility: "hidden" }} />
        <circle data-coin fill="var(--color-lime)" stroke="var(--color-indigo)" style={{ opacity: 0 }} />
      </svg>

      <div className="relative mx-auto max-w-[80rem] px-5 pt-28 sm:px-8 lg:pt-44">
        <h2 data-header className="max-w-4xl font-display text-[clamp(2.5rem,6vw,5rem)] leading-[0.96] font-bold tracking-[-0.05em]">
          De la foto a la respuesta, sin salir de WhatsApp
        </h2>
        <ol className="mt-24 grid gap-24 lg:mt-40 lg:gap-44">
          {STEPS.map((step, i) => (
            <li key={step.title} data-step data-tilt={step.tilt} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-20">
              <div className={cn("flex", i % 2 ? "justify-start lg:justify-center" : "justify-end lg:order-2 lg:justify-center")}>
                <div data-anchor>
                  <div data-art style={{ rotate: `${step.tilt}deg` }}>
                    {step.art}
                  </div>
                </div>
              </div>
              <div className={cn("rounded-panel bg-paper py-3 lg:bg-transparent lg:py-0", i % 2 === 0 && "lg:justify-self-end lg:pr-6")}>
                <h3 data-copy className="max-w-md font-display text-4xl leading-none font-bold tracking-[-0.04em] sm:text-5xl">
                  {step.title}
                </h3>
                <p data-copy className="mt-4 max-w-sm text-lg leading-relaxed text-pretty text-ink-soft">
                  {step.text}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-36 flex flex-col items-center text-center lg:mt-52">
          <div data-end className="relative">
            <LogoMark className="size-32 sm:size-40" />
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} data-spark aria-hidden className={cn("absolute top-1/2 left-1/2 -mt-1.5 -ml-1.5 size-3 rounded-full opacity-0", ["bg-lime-deep", "bg-indigo", "bg-lilac"][i % 3])} />
            ))}
          </div>
          <p data-final className="mt-8 font-display text-[clamp(3rem,8vw,6.5rem)] leading-[0.92] font-bold tracking-[-0.055em]">
            Sí entró.
          </p>
        </div>
      </div>
    </section>
  );
}

function Notice({ icon, title, text, className }: { icon: IconSvgElement; title: string; text: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3.5 rounded-[1.5rem] bg-card p-3.5 shadow-float", className)}>
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-lilac text-ink">
        <Icon icon={icon} className="size-6" />
      </span>
      <span>
        <span className="block text-sm text-ink-soft">{title}</span>
        <span className="block leading-snug font-medium">{text}</span>
      </span>
    </div>
  );
}

type Gsap = typeof import("gsap").gsap;
type Trigger = typeof import("gsap/ScrollTrigger").ScrollTrigger;

function startTrail(section: HTMLElement, gsap: Gsap, ScrollTrigger: Trigger) {
  const one = <T extends Element>(name: string) => section.querySelector<T>(`[data-${name}]`)!;
  const svg = one<SVGSVGElement>("svg");
  const ghost = one<SVGPathElement>("ghost");
  const line = one<SVGPathElement>("line");
  const coin = one<SVGCircleElement>("coin");
  const header = one<HTMLElement>("header");
  const end = one<HTMLElement>("end");
  const steps = [...section.querySelectorAll<HTMLElement>("[data-step]")];
  const anchors = steps.map((li) => li.querySelector<HTMLElement>("[data-anchor]")!);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let total = 0;
  let width = 16;
  let marks: number[] = [];
  let samples: { len: number; reach: number }[] = [];

  /** Arma la ruta con las posiciones de ahora. Corre en cada refresh (cambio de tamaño, fuentes). */
  function build() {
    const box = section.getBoundingClientRect();
    const W = box.width;
    const center = (el: Element): Pt => {
      const b = el.getBoundingClientRect();
      return { x: b.left - box.left + b.width / 2, y: b.top - box.top + b.height / 2 };
    };
    const desk = W >= 1024;
    width = desk ? 20 : 14;
    const tile = end.getBoundingClientRect();
    const stops = anchors.map(center);
    // Entra por arriba de la ranura, con espacio para que la moneda caiga.
    const slot: Pt = { x: center(end).x, y: tile.top - box.top + 4 };
    const head = header.getBoundingClientRect();
    const start: Pt = desk ? { x: W + 60, y: head.top - box.top + head.height / 2 } : { x: W + 30, y: head.bottom - box.top + 18 };

    const pts: Pt[] = [start];
    const at: number[] = [];
    const go = (from: Pt, c1: Pt, c2: Pt, to: Pt, loop?: Loop) => pts.push(...sampleTramo(from, c1, c2, to, loop, loop ? 110 : 64));
    const first = stops[0]!;
    const drop = first.y - start.y;
    go(start, { x: W * (desk ? 0.8 : 0.1), y: start.y + (desk ? 0 : drop * 0.2) }, { x: first.x, y: first.y - drop * 0.55 }, first);
    stops.forEach((p, i) => {
      at.push(pts.length - 1);
      const next = stops[i + 1] ?? slot;
      const gap = next.y - p.y;
      const loop = desk && i % 2 === 0 && i < stops.length - 1 ? { t0: 0.36, t1: 0.74, rx: Math.min(W * 0.055, gap * 0.18), ry: Math.min(W * 0.05, gap * 0.14) } : undefined;
      go(p, { x: p.x, y: p.y + gap * 0.6 }, { x: next.x, y: next.y - gap * (desk ? 0.5 : 0.65) }, next, loop);
    });

    const d = `${moveTo(start)} ${smoothSegments(pts).join(" ")}`;
    svg.setAttribute("viewBox", `0 0 ${W} ${box.height}`);
    for (const path of [ghost, line]) {
      path.setAttribute("d", d);
      path.setAttribute("stroke-width", String(width));
    }
    coin.setAttribute("r", String(width * 0.95));
    coin.setAttribute("stroke-width", String(width * 0.34));
    total = line.getTotalLength();
    line.style.strokeDasharray = `${total} ${total + 10}`;

    const run = [0];
    for (let k = 1; k < pts.length; k++) run.push(run[k - 1]! + Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.y - pts[k - 1]!.y));
    const ratio = total / run.at(-1)!;
    let reach = -Infinity;
    samples = pts.map((p, k) => ({ len: Math.min(run[k]! * ratio, total), reach: (reach = Math.max(reach, p.y)) }));
    marks = at.map((k) => samples[k]!.len);
  }

  if (reduced) {
    const draw = () => {
      build();
      line.style.visibility = "visible";
    };
    const watch = new ResizeObserver(draw);
    watch.observe(section);
    return () => watch.disconnect();
  }

  const reveals = steps.map((li) => {
    const tilt = Number(li.dataset.tilt);
    return gsap
      .timeline({ paused: true })
      .fromTo(li.querySelector("[data-art]"), { scale: 0.4, opacity: 0, rotate: tilt * 5, filter: "blur(10px)" }, { scale: 1, opacity: 1, rotate: tilt, filter: "blur(0px)", duration: 0.85, ease: "back.out(1.5)" }, 0)
      .fromTo(li.querySelectorAll("[data-copy]"), { opacity: 0.12, y: 22 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.09, ease: "power3.out" }, 0.1);
  });

  const sparks = [...section.querySelectorAll<HTMLElement>("[data-spark]")];
  const landing = gsap
    .timeline({ paused: true })
    .fromTo(end.querySelector("circle"), { y: -24 }, { y: 0, duration: 0.5, ease: "bounce.out" }, 0)
    .fromTo(end.querySelector("svg"), { scale: 1 }, { keyframes: [{ scaleY: 0.92, scaleX: 1.05, duration: 0.12 }, { scaleY: 1, scaleX: 1, duration: 0.7, ease: "elastic.out(1, 0.4)" }], transformOrigin: "50% 100%" }, 0.16)
    .fromTo(one("final"), { opacity: 0, y: 40, filter: "blur(14px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "power3.out" }, 0.2);
  sparks.forEach((spark, i) => {
    const angle = (i / sparks.length) * Math.PI * 2;
    const far = 120 + (i % 3) * 26;
    landing.fromTo(spark, { x: 0, y: 0, opacity: 1, scale: 0.4 }, { x: Math.cos(angle) * far, y: Math.sin(angle) * far, scale: 1, duration: 0.7, ease: "power3.out", immediateRender: false }, 0.2).to(spark, { opacity: 0, scale: 0, duration: 0.35 }, 0.7);
  });

  const on = steps.map(() => false);
  let landed = false;
  function render(raw: number) {
    if (!total) return;
    const len = Math.max(0, Math.min(total, raw));
    line.style.strokeDashoffset = String(total - len);
    line.style.visibility = len > 0.5 ? "visible" : "hidden";
    const tip = line.getPointAtLength(len);
    coin.setAttribute("cx", String(tip.x));
    coin.setAttribute("cy", String(tip.y));
    const arrived = len >= total - width;
    coin.style.opacity = len > 0.5 && !arrived ? "1" : "0";
    reveals.forEach((tl, i) => {
      // Un poco antes de tocar el centro: la tarjeta sale a recibir la moneda.
      const now = len >= marks[i]! - 90;
      if (now === on[i]) return;
      on[i] = now;
      if (now) tl.timeScale(1).play();
      else tl.timeScale(1.6).reverse();
    });
    if (arrived === landed) return;
    landed = arrived;
    if (arrived) landing.timeScale(1).play();
    else landing.timeScale(2).reverse();
  }

  const state = { len: 0 };
  const follow = gsap.quickTo(state, "len", { duration: 0.6, ease: "power3.out", onUpdate: () => render(state.len) });
  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top bottom",
    end: "bottom top",
    onUpdate: (self) => follow(lengthAtY(samples, self.scroll() + window.innerHeight * (HEAD - 1) - self.start)),
    onRefresh: (self) => {
      build();
      const len = lengthAtY(samples, self.scroll() + window.innerHeight * (HEAD - 1) - self.start);
      follow(len, len);
      render(len);
    },
  });
  ScrollTrigger.refresh();
  // Lo de arriba puede cambiar de alto después (fuentes, celular de la portada).
  let timer: ReturnType<typeof setTimeout>;
  const watch = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => ScrollTrigger.refresh(), 150);
  });
  watch.observe(section);
  watch.observe(document.body);

  return () => {
    clearTimeout(timer);
    watch.disconnect();
    trigger.kill();
    for (const tl of [...reveals, landing]) tl.revert();
  };
}
