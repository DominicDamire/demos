// The can: a 500 ml one, 66 by 168 mm. The wall has radius 1, so the can is 5.09 high. Its middle is at 0. Copied from our own earlier drink page and stretched; the grip is new.
import * as T from './vendor/three.module.min.js';
const { PI, sin, cos, hypot, abs, min, max } = Math, TAU = PI * 2;
const arc = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + cos(t) * r, cy + sin(t) * r]; });
const curve = (p, q, r, s, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * u * p[k] + 3 * u * u * t * q[k] + 3 * u * t * t * r[k] + t * t * t * s[k]); });
const UP = 1.088, DOWN = 0.522; // how far the top and the foot of the short can move apart
export const HALF = 2.545, TOP = 1.459 + UP, TAB = 1.332 + UP + 0.03; // TOP: the rim of the lid, TAB: the height the ring pull turns at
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
const wall = (rows, foot = 8, neck = 22) => [...curve([0.86, -1.92 - DOWN], [0.96, -1.87 - DOWN], [1, -1.82 - DOWN], [1, -1.7 - DOWN], foot),
  ...Array.from({ length: rows + 1 }, (_, i) => [1, GRIP.low + (GRIP.high - GRIP.low) * i / rows]), ...[-0.4, 0.2, 0.9, 1.6].map(y => [1, y]),
  ...curve([1, 0.84 + UP], [1, 1.1 + UP], [0.805, 1.04 + UP], [0.795, 1.3 + UP], neck)];
const plain = wall(2), run = [0]; for (let i = 1; i < plain.length; i++) run.push(run[i - 1] + hypot(plain[i][0] - plain[i - 1][0], plain[i][1] - plain[i - 1][1]));
export const LENGTH = run.at(-1);
export const yOf = v => { const at = v * LENGTH; let i = 1; while (i < run.length - 1 && run[i] < at) i++; return plain[i - 1][1] + (at - run[i - 1]) / (run[i] - run[i - 1]) * (plain[i][1] - plain[i - 1][1]); }; // back from a place on the label to a height
export const vOf = y => { let i = 1; while (i < plain.length - 1 && plain[i][1] < y) i++; return (run[i - 1] + (y - plain[i - 1][1]) / (plain[i][1] - plain[i - 1][1]) * (run[i] - run[i - 1])) / LENGTH; };
export function body(far) { // far: for the cans in the crowd, fewer points in the curves. The teeth are real: two points a tooth, each way, land exactly on the peaks and the crossings of the grooves
  const rows = Math.round((GRIP.high - GRIP.low) / GRIP.tall * 2), g = lathe(wall(rows, ...(far ? [4, 10] : [])), GRIP.teeth * 2), p = g.attributes.position, u = g.attributes.uv, ix = g.index, m = p.count / (GRIP.teeth * 2 + 1), first = far ? 5 : 9;
  for (let j = 0; j < GRIP.teeth * 2; j++) for (let r = 0; r < rows; r++) if ((j + r) % 2) { const a = first + r + j * m, b = a + m; ix.array.set([a, b, b + 1, a, b + 1, a + 1], (j * (m - 1) + first + r) * 6); } // every square is split along its groove
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < GRIP.low - 1e-4 || y > GRIP.high + 1e-4) continue; const edge = min(1, min(y - GRIP.low, GRIP.high - y) / 0.03), odd = abs(sin((Math.floor(i / m) % (GRIP.teeth * 2)) * 12.99 + (i % m) * 78.23) * 43758.55) % 1, k = 1 - GRIP.deep * max(0, edge) * (1 - (0.84 + 0.12 * odd) * tooth(u.getX(i), y)); /* no two points quite as high */ p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  return g;
}
function join(parts) {
  const out = { position: [], normal: [], uv: [] }, index = []; let n = 0;
  for (const g of parts) { const m = g.attributes.position.count; for (const k in out) for (const v of g.attributes[k].array) out[k].push(v); if (g.index) for (const i of g.index.array) index.push(i + n); else for (let i = 0; i < m; i++) index.push(i + n); n += m; g.dispose(); }
  const g = new T.BufferGeometry; for (const k in out) g.setAttribute(k, new T.Float32BufferAttribute(out[k], k === 'uv' ? 2 : 3)); g.setIndex(index); return g;
}
export function metal(around) { // foot, double seam, groove, panel, rivet. What is pressed into the panel is drawn by steel() in scene.js
  const L = 1.332, up = ps => ps.map(([x, y]) => [x, y + UP]), down = ps => ps.map(([x, y]) => [x, y - DOWN]);
  const g = join([lathe(down([[0, -1.72], [0.25, -1.735], [0.5, -1.8], [0.62, -1.88], ...arc(0.7, -1.985, 0.035, PI, TAU, 8), [0.78, -1.945], [0.862, -1.918]]), around),
    lathe(up([[0.793, 1.295], [0.797, 1.335], [0.812, 1.348], ...arc(0.817, 1.37, 0.022, -PI / 2, 0, 5), [0.839, 1.4], ...arc(0.812, 1.432, 0.027, 0, PI, 12), [0.778, 1.4], [0.755, 1.32], [0.727, 1.24], ...arc(0.704, 1.236, 0.022, 0, -PI, 8), [0.68, 1.3], ...arc(0.664, L - 0.014, 0.014, 0, PI / 2, 5), [0.62, L], [0.605, L], ...arc(0.585, L - 0.006, 0.02, 0.4, PI - 0.4, 6), [0.565, L], [0.55, L], [0, L]]), around),
    lathe(up([[0.15, 0], [0.13, 0.014], [0.09, 0.016], [0.075, 0.03], [0.074, 0.066], ...arc(0.06, 0.07, 0.014, 0, PI / 2, 4), [0.047, 0.083], [0.036, 0.074], [0, 0.071]].map(([r, y]) => [r, y + L])), 24)]);
  return g;
}
// a rim rolled over along a closed line: `line` in the plane of the lid, the roll `wide` across and `high` up and down
function roll(line, wide, high, up, around) {
  const n = line.length, position = [], normal = [], index = []; for (let i = 0; i < n; i++) { const a = line[(i + n - 1) % n], b = line[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]), x = (b[1] - a[1]) / l, y = -(b[0] - a[0]) / l; for (let k = 0; k < around; k++) { const c = cos(k / around * TAU), s = sin(k / around * TAU), q = hypot(c * high, s * wide); position.push(line[i][0] + x * c * wide, up + s * high, -line[i][1] - y * c * wide); normal.push(x * c * high / q, s * wide / q, -y * c * high / q); const j = (i + 1) % n, m = (k + 1) % around; index.push(i * around + k, j * around + k, j * around + m, i * around + k, j * around + m, i * around + m); } }
  const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(position.length / 3 * 2), 2)); g.setIndex(index); return g;
}
// The ring pull, 25 by 17.5 mm: sheet metal whose edge is rolled under, a finger hole with a rolled edge of its own, and round the rivet a cut that leaves a tongue to bend. It lies on the lid with its nose over the opening. far: for the crowd
export function tab(far) {
  const n = far ? 5 : 18, s = new T.Shape; s.moveTo(-0.145, -0.2); s.bezierCurveTo(-0.12, -0.285, 0.12, -0.285, 0.145, -0.2); s.bezierCurveTo(0.185, -0.08, 0.215, 0.05, 0.213, 0.2); s.bezierCurveTo(0.21, 0.4, 0.12, 0.485, 0, 0.485); s.bezierCurveTo(-0.12, 0.485, -0.21, 0.4, -0.213, 0.2); s.bezierCurveTo(-0.215, 0.05, -0.185, -0.08, -0.145, -0.2);
  const line = s.getPoints(n).map(p => [p.x, p.y]); line.pop(); const m = far ? 14 : 44, hole = Array.from({ length: m }, (_, i) => { const a = i / m * TAU; return [cos(a) * 0.128, 0.302 + sin(a) * (sin(a) > 0 ? 0.114 : 0.1)]; });
  const web = new T.Shape(line.map(p => new T.Vector2(...p))); web.holes.push(new T.Path(hole.map(p => new T.Vector2(...p)))); const half = (r, up) => Array.from({ length: far ? 7 : 19 }, (_, i) => { const a = PI * i / (far ? 6 : 18), sq = v => Math.sign(v) * abs(v) ** 0.6; return new T.Vector2(sq(cos(a)) * r, up + sq(sin(a)) * r * 0.62); }), cut = new T.Path([new T.Vector2(0.119, -0.1), ...half(0.119, 0.045), new T.Vector2(-0.119, -0.1), new T.Vector2(-0.104, -0.1), ...half(0.104, 0.045).reverse(), new T.Vector2(0.104, -0.1)]), nail = new T.Path; nail.absarc(0, 0, 0.082, 0, TAU); web.holes.push(cut, nail);
  return join([roll(line, 0.024, 0.027, 0.027, far ? 5 : 12), roll(hole, 0.017, 0.02, 0.03, far ? 5 : 10), new T.ExtrudeGeometry(web, { depth: 0.008, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 1, curveSegments: far ? 6 : 20 }).rotateX(-PI / 2).translate(0, 0.014, 0)]).scale(1.1, 1, 0.94).translate(0, TAB, 0);
}
// once it is open: the hole with the drink standing in it, and the torn edge round it
export const opening = () => { const o = new T.Shape; o.absellipse(0, 0, 0.246, 0.184, 0, TAU); const g = new T.ShapeGeometry(o, 40), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5 + u.getX(i) / 0.51, 0.5 + u.getY(i) / 0.4); return g.rotateX(-PI / 2).translate(0, 0, 0.32); };
export const lip = () => new T.TorusGeometry(1, 0.03, 8, 72).rotateX(PI / 2).scale(0.25, 0.25, 0.188).translate(0, 0, 0.32);
