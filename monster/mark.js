// The two marks of the page, and nothing else decides what they look like.
// 1. LOGO: a picture, printed on the can exactly as it is. A bigger file under the same name just works: it is placed by what is lit in it, not by its size.
// 2. CUTS: what the hand leaves in the wall. Our own shape: four claws dragged straight down by the weight of an arm.
const { PI, sin, min, max, hypot } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const random = q => () => (q = q * 48271 % 2147483647) / 2147483647;
export const LOGO = { src: new URL('art/logo-from-damir.webp', import.meta.url).href, tall: 2.42, at: [0, 0.03] }; // tall: height of the mark in can sizes (the can has radius 1), at: its middle
// x: where the finger is, top and foot: where its claw goes in and comes out, wide: half width of the cut, late: seconds behind the first finger, seed: its tears
export const CUTS = [
  { x: -0.68, top: 1.03, foot: -0.98, wide: 0.074, late: 0.030, seed: 11 },
  { x: -0.235, top: 1.25, foot: -1.20, wide: 0.092, late: 0.004, seed: 29 },
  { x: 0.225, top: 1.20, foot: -1.14, wide: 0.096, late: 0, seed: 47 },
  { x: 0.665, top: 0.93, foot: -0.90, wide: 0.076, late: 0.038, seed: 83 },
];
const saw = (seed, gap, deep) => { const r = random(seed * 131 + 7), k = [[0, 0]]; for (let i = 0; i < 6; i++) r(); let x = 0; while (x < 1) { x += gap * (0.35 + 1.5 * r()); k.push([x, r() < 0.3 ? r() * deep : r() * 0.3 * deep]); if (r() < 0.55) k.push([x + 0.004 + 0.006 * r(), 0.1 * deep * r()]); } return u => { let i = 1; while (i < k.length - 1 && k[i][0] < u) i++; const [a, p] = k[i - 1], [b, q] = k[i]; return lerp(p, q, clamp((u - a) / (b - a || 1))); }; };

// One cut, ready to ask. u goes 0 to 1 the way the claw goes. line(u): the middle, side(u): to the left of it, wide(u, 1 or -1): the half width with its nicks, clean(u): the same without
export function cut(c) {
  const line = u => [c.x * (1 - 0.10 * u) + 0.085 * sin(PI * (0.08 + 0.86 * u)) - 0.05 * u + 0.010 * sin(u * 9 + c.seed), lerp(c.top, c.foot, u)]; // the arm swings a little about its elbow, and the fingers close a little under load
  const side = u => { const a = line(u - 0.004), b = line(u + 0.004), l = hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const clean = u => { u = clamp(u); return c.wide * min(1, (u / 0.045) ** 0.6) * (1 - u ** 3.2) ** 0.8 * (0.86 + 0.16 * sin(u * 5 + c.seed)); }, teeth = { 1: saw(c.seed, 0.075, 0.46), '-1': saw(c.seed + 5, 0.06, 0.4) }; // a round hole where it went in, a thin end where it came out
  return { ...c, line, side, clean, wide: (u, s) => clean(u) * (s > 0 ? 1.08 : 0.92) * (1 - teeth[s](u)) };
}
export const cuts = CUTS.map(cut);
// The outline as points, all the way round. grow: how far outside the real edge
export function outline(c, n = 220, grow = 0) {
  const one = s => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, [x, y] = c.line(u), [a, b] = c.side(u), w = (c.wide(u, s) + grow) * s; return [x + a * w, y + b * w]; });
  return [...one(1), ...one(-1).reverse()];
}
