// The can: a 500 ml one, 66 by 168 mm. The wall has radius 1, so the can is 5.09 high. Its middle is at 0. Copied from ../gollop (our own) and stretched; the grip is new.
import * as T from './vendor/three.module.min.js';
const { PI, sin, cos, hypot, abs, min, max } = Math, TAU = PI * 2;
const arc = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + cos(t) * r, cy + sin(t) * r]; });
const curve = (p, q, r, s, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * u * p[k] + 3 * u * u * t * q[k] + 3 * u * t * t * r[k] + t * t * t * s[k]); });
const UP = 1.088, DOWN = 0.522; // how far the top and the foot of the short can move apart
export const HALF = 2.545, TOP = 1.459 + UP; // TOP: the rim of the lid
// the grip: TEETH pyramids round the can, each TALL high, cut DEEP into the wall between LOW and HIGH
export const GRIP = { teeth: 44, tall: 0.2, deep: 0.036, low: -2.1, high: -0.9 };
const tri = x => abs(x - Math.floor(x) - 0.5) * 2;
export const tooth = (u, y) => { const s = u * GRIP.teeth, t = (y - GRIP.low) / GRIP.tall; return min(tri(s + t), tri(s - t)); }; // 0 in a groove, 1 on a point

function lathe(points, around) {
  const p = points.filter((a, i) => !i || hypot(a[0] - points[i - 1][0], a[1] - points[i - 1][1]) > 1e-5), g = new T.LatheGeometry(p.map(a => new T.Vector2(...a)), around, PI, TAU);
  const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, at[i % p.length] / at.at(-1)); // v runs with the length of the wall, so no print is stretched
  return g;
}
const wall = rows => [...curve([0.86, -1.92 - DOWN], [0.96, -1.87 - DOWN], [1, -1.82 - DOWN], [1, -1.7 - DOWN], 8),
  ...Array.from({ length: rows + 1 }, (_, i) => [1, GRIP.low + (GRIP.high - GRIP.low) * i / rows]), ...[-0.4, 0.2, 0.9, 1.6].map(y => [1, y]),
  ...curve([1, 0.84 + UP], [1, 1.1 + UP], [0.805, 1.04 + UP], [0.795, 1.3 + UP], 22)];
const plain = wall(2), run = [0]; for (let i = 1; i < plain.length; i++) run.push(run[i - 1] + hypot(plain[i][0] - plain[i - 1][0], plain[i][1] - plain[i - 1][1]));
export const LENGTH = run.at(-1);
export const vOf = y => { let i = 1; while (i < plain.length - 1 && plain[i][1] < y) i++; return (run[i - 1] + (y - plain[i - 1][1]) / (plain[i][1] - plain[i - 1][1]) * (run[i] - run[i - 1])) / LENGTH; };
export function body() { // the teeth are real: two points a tooth, each way, land exactly on the peaks and the crossings of the grooves
  const rows = Math.round((GRIP.high - GRIP.low) / GRIP.tall * 2), g = lathe(wall(rows), GRIP.teeth * 2), p = g.attributes.position, u = g.attributes.uv, ix = g.index, m = p.count / (GRIP.teeth * 2 + 1), first = plain.findIndex(a => a[1] >= GRIP.low - 1e-6);
  for (let j = 0; j < GRIP.teeth * 2; j++) for (let r = 0; r < rows; r++) if ((j + r) % 2) { const a = first + r + j * m, b = a + m; ix.array.set([a, b, b + 1, a, b + 1, a + 1], (j * (m - 1) + first + r) * 6); } // every square is split along its groove
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < GRIP.low - 1e-4 || y > GRIP.high + 1e-4) continue; const edge = min(1, min(y - GRIP.low, GRIP.high - y) / 0.03), k = 1 - GRIP.deep * max(0, edge) * (1 - 0.95 * tooth(u.getX(i), y)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  return g;
}
function join(parts) {
  const out = { position: [], normal: [], uv: [] }, index = []; let n = 0;
  for (const g of parts) { const m = g.attributes.position.count; for (const k in out) for (const v of g.attributes[k].array) out[k].push(v); if (g.index) for (const i of g.index.array) index.push(i + n); else for (let i = 0; i < m; i++) index.push(i + n); n += m; g.dispose(); }
  const g = new T.BufferGeometry; for (const k in out) g.setAttribute(k, new T.Float32BufferAttribute(out[k], k === 'uv' ? 2 : 3)); g.setIndex(index); return g;
}
export function metal(around) { // foot, double seam, groove, panel, rivet. The top is painted flat from above, everything lower takes the plain corner
  const L = 1.332, up = ps => ps.map(([x, y]) => [x, y + UP]), down = ps => ps.map(([x, y]) => [x, y - DOWN]);
  const g = join([lathe(down([[0, -1.72], [0.25, -1.735], [0.5, -1.8], [0.62, -1.88], ...arc(0.7, -1.985, 0.035, PI, TAU, 8), [0.78, -1.945], [0.862, -1.918]]), around),
    lathe(up([[0.793, 1.295], [0.797, 1.335], [0.812, 1.348], ...arc(0.817, 1.37, 0.022, -PI / 2, 0, 5), [0.839, 1.4], ...arc(0.812, 1.432, 0.027, 0, PI, 12), [0.778, 1.4], [0.755, 1.32], [0.727, 1.24], ...arc(0.704, 1.236, 0.022, 0, -PI, 8), [0.68, 1.3], ...arc(0.664, L - 0.014, 0.014, 0, PI / 2, 5), [0.62, L], [0.605, L], ...arc(0.585, L - 0.006, 0.02, 0.4, PI - 0.4, 6), [0.565, L], [0.55, L], [0, L]]), around),
    lathe(up([[0.15, 0], [0.13, 0.014], [0.09, 0.016], [0.075, 0.03], [0.074, 0.05], ...arc(0.06, 0.054, 0.014, 0, PI / 2, 4), [0.045, 0.066], [0.036, 0.058], [0, 0.056]].map(([r, y]) => [r, y + L])), 24)]);
  const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) p.getY(i) > 2.2 ? u.setXY(i, 0.5 + p.getX(i) / 1.72, 0.5 - p.getZ(i) / 1.72) : u.setXY(i, 0.01, 0.01); return g;
}
export function tab() { // the ring pull. It lies on the lid with its nose over the opening
  const edge = (k = 0) => { const s = new T.Shape, a = 0.13 - k * 0.8, b = 0.21 - k; s.moveTo(-a, -0.2 + k * 0.7); s.bezierCurveTo(-a + 0.02, -0.3 + k, a - 0.02, -0.3 + k, a, -0.2 + k * 0.7); s.bezierCurveTo(b - 0.01, -0.05, b + 0.01, 0.2, b - 0.01, 0.36 - k * 0.2); s.bezierCurveTo(b - 0.04, 0.56 - k, -b + 0.04, 0.56 - k, -b + 0.01, 0.36 - k * 0.2); s.bezierCurveTo(-b - 0.01, 0.2, -b + 0.01, -0.05, -a, -0.2 + k * 0.7); return s; };
  const round = (y, r) => { const c = new T.Path; c.absarc(0, y, r, 0, TAU); return c; }, press = (s, depth, bevel, up, bevelSegments) => new T.ExtrudeGeometry(s, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments, curveSegments: 14 }).rotateX(-PI / 2).translate(0, up, 0);
  const rim = edge(); rim.holes.push(new T.Path(edge(0.05).getPoints(14))); const web = edge(0.04); web.holes.push(round(0.325, 0.108), round(0, 0.085)); const lip = new T.Shape; lip.absarc(0, 0.325, 0.132, 0, TAU); lip.holes.push(round(0.325, 0.108));
  return join([press(rim, 0.026, 0.02, 0.02, 3), press(web, 0.008, 0.006, 0.026, 1), press(lip, 0.012, 0.012, 0.03, 2)]).translate(0, 1.332 + UP + 0.03, 0);
}
export const GAP = 1.03; // half the distance between two cans in the pack
export function clamp4() { // the clamp that locks four cans: one thick plate, four collars, a slot for the hand
  const r = 0.98, o = GAP, s = new T.Shape; s.absarc(o, o, r, 0, PI / 2); s.absarc(-o, o, r, PI / 2, PI); s.absarc(-o, -o, r, PI, PI * 1.5); s.absarc(o, -o, r, PI * 1.5, TAU); s.closePath();
  for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const h = new T.Path; h.absarc(x * o, y * o, 0.775, 0, TAU, true); s.holes.push(h); }
  const plate = new T.ExtrudeGeometry(s, { depth: 0.13, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 3, curveSegments: 28 }).rotateX(-PI / 2).translate(0, TOP - 0.1, 0);
  const bar = new T.Shape, w = 1.5, h = 0.3, c = 0.14; bar.moveTo(-w + c, -h); for (const [x, y] of [[w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]]) bar.lineTo(x, y); bar.closePath();
  const slot = new T.Path, a = 1.12, b = 0.13; slot.moveTo(-a, 0); for (const [x, y] of [[-a + 0.1, b], [a - 0.1, b], [a, 0], [a - 0.1, -b], [-a + 0.1, -b]]) slot.lineTo(x, y); slot.closePath(); bar.holes.push(slot);
  const handle = new T.ExtrudeGeometry(bar, { depth: 0.1, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 }).translate(0, 0, -0.05).translate(0, TOP + 0.36, 0);
  return join([plate, handle]);
}
