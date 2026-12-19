/**
 * Geometría de la línea de <PaymentTrail> (pura, sin DOM). Pasa exactamente por
 * los puntos dados con una Catmull-Rom centrípeta, así nunca hace picos.
 */

export interface Pt {
  x: number
  y: number
}

const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y)

/**
 * Segmentos cúbicos ("C x1 y1 x2 y2 x y") de una Catmull-Rom centrípeta por `pts`.
 * Devuelve uno por tramo, para poder medir cuánto camino hay hasta cada punto.
 */
export function smoothSegments(pts: Pt[], alpha = 0.5): string[] {
  const n = pts.length
  const at = (i: number): Pt => {
    // Puntos fantasma en los extremos: prolongan el primer y el último tramo.
    if (i < 0) return { x: 2 * pts[0]!.x - pts[1]!.x, y: 2 * pts[0]!.y - pts[1]!.y }
    if (i >= n) return { x: 2 * pts[n - 1]!.x - pts[n - 2]!.x, y: 2 * pts[n - 1]!.y - pts[n - 2]!.y }
    return pts[i]!
  }
  const out: string[] = []
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const t01 = Math.max(dist(p0, p1) ** alpha, 1e-3)
    const t12 = Math.max(dist(p1, p2) ** alpha, 1e-3)
    const t23 = Math.max(dist(p2, p3) ** alpha, 1e-3)
    const m1 = {
      x: p2.x - p1.x + t12 * ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12)),
      y: p2.y - p1.y + t12 * ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12)),
    }
    const m2 = {
      x: p2.x - p1.x + t12 * ((p3.x - p2.x) / t23 - (p3.x - p1.x) / (t12 + t23)),
      y: p2.y - p1.y + t12 * ((p3.y - p2.y) / t23 - (p3.y - p1.y) / (t12 + t23)),
    }
    const c1 = { x: p1.x + m1.x / 3, y: p1.y + m1.y / 3 }
    const c2 = { x: p2.x - m2.x / 3, y: p2.y - m2.y / 3 }
    out.push(`C ${r(c1.x)} ${r(c1.y)} ${r(c2.x)} ${r(c2.y)} ${r(p2.x)} ${r(p2.y)}`)
  }
  return out
}

const r = (v: number) => Math.round(v * 10) / 10

export const moveTo = (p: Pt) => `M ${r(p.x)} ${r(p.y)}`

const cubic = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const u = 1 - t
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  }
}

const smoother = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10))

/** Lazo sobre un tramo: entre `t0` y `t1` del tramo, con radios `rx` (a lo largo) y `ry` (hacia arriba). */
export interface Loop {
  t0: number
  t1: number
  rx: number
  ry: number
}

/**
 * Puntos de un tramo: una Bézier cúbica de `from` a `to` (sin incluir `from`) con,
 * opcionalmente, un lazo ovalado encima. El lazo es un giro completo que se suma
 * al avance (como un trocoide): avanza, sube, vuelve cruzándose y sigue. Entra y
 * sale con velocidad cero (smootherstep), así que el trazo no tiene quiebres.
 */
export function sampleTramo(from: Pt, c1: Pt, c2: Pt, to: Pt, loop?: Loop, steps = 64): Pt[] {
  let d = { x: 0, y: 1 }
  let n = { x: 0, y: -1 }
  if (loop) {
    const tc = (loop.t0 + loop.t1) / 2
    const a = cubic(from, c1, c2, to, tc - 0.01)
    const b = cubic(from, c1, c2, to, tc + 0.01)
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
    // Normal que apunta hacia arriba en pantalla: el lazo siempre sube.
    n = d.x >= 0 ? { x: d.y, y: -d.x } : { x: -d.y, y: d.x }
  }
  const pts: Pt[] = []
  for (let k = 1; k <= steps; k++) {
    const t = k / steps
    const p = cubic(from, c1, c2, to, t)
    if (loop && t > loop.t0 && t < loop.t1) {
      const w = smoother((t - loop.t0) / (loop.t1 - loop.t0)) * Math.PI * 2
      const fwd = loop.rx * Math.sin(w)
      const up = loop.ry * (1 - Math.cos(w))
      p.x += d.x * fwd + n.x * up
      p.y += d.y * fwd + n.y * up
    }
    pts.push(p)
  }
  return pts
}

/**
 * Cuánto camino dibujar para que la punta quede a la altura `y`. Usa el máximo
 * de `y` recorrido, así un lazo (que sube) se dibuja de un solo trazo.
 */
export function lengthAtY(samples: { len: number; reach: number }[], y: number): number {
  if (!samples.length || y <= samples[0]!.reach) return 0
  const last = samples[samples.length - 1]!
  if (y >= last.reach) return last.len
  let lo = 0
  let hi = samples.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (samples[mid]!.reach < y) lo = mid
    else hi = mid
  }
  const a = samples[lo]!
  const b = samples[hi]!
  const t = b.reach === a.reach ? 1 : (y - a.reach) / (b.reach - a.reach)
  return a.len + (b.len - a.len) * t
}
