// Marlstone Rise: a glass tower going up in the real centre of Manchester. The API is in README.md. Units are metres, y is up, x is east, z is south.
// Nothing is animated piece by piece in JavaScript: every piece carries the moment it arrives (and leaves) as a vertex attribute,
// and one number, uP, moves them all in the shader. So the same p is always the same picture, forwards and backwards.
import * as THREE from 'three';
import { FLATS, flatOn, setOf } from './layouts.mjs';
import { FH, level, A, B, BLADES, RAD, bayOf, cityOf } from './town.js';
import { middle, outline, rest } from './above.js';
export { level };

const { sin, cos, abs, min, max, PI, hypot, floor, round } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- the tower in numbers
// Two slim blades of glass slide past each other. The west one has 42 floors and a sloping crown; the east one stops at 38 and its roof is a garden.
export const FLOORS = 42, END = 6;
const PANEL = 1.5, SETBACK = 2, ROOF = level(43), DECK = level(39);
const crownAt = z => ROOF + mix(4.5, 13, clamp((z - A.z0) / (A.z1 - A.z0)));          // the crown slopes up to the south
export const TIP = crownAt(A.z1);
export const PIT = { x: 21, z: 18, y: -5.5 }, SITE = { x0: -33, x1: 33, z0: -42, z1: 21 };
// when things happen, in p
export const coreAt = n => 2.32 + (n - 1) * 0.035, slabAt = n => 2.72 + (n - 1) * 0.046, glassAt = n => 3.62 + (n - 3) * 0.042;
export const coreTop = q => clamp((q - 2.32) / 0.035, 0, 44) * FH;
export const CRANE = { x: 23.5, z: 1 };
// where the flight to a window ends. walk.html starts from the same place, so these four are a contract: see HANDOFF-HOME.md
const RING = 72;
export const ARRIVE = { away: 1.7, eye: 1.6, fov: 64 };
// the room behind that window is two pictures of the real flat, taken from ARRIVE by assets/tools/stills.py: the room without its front, and the window frames alone. BAY metres of front, as wide as the bay and as high as the room
const BAY = [4.5, 2.7], roomOf = id => { const f = FLATS[id], m = f.rooms[0], c = f.openings.find(o => o.glaze && o.axis === 'z').c; return [c - m.x1, c - m.x0, m.z1 + 0.3]; }; // left wall, right wall and back wall, seen from the middle of the glass. The plans run right to left when you face the front

// the outline of a blade as a run of panels, anticlockwise from above, left to right when you face it
export function ring(b, inset = 0, r = RAD - inset, step = PANEL) {
  const x0 = b.x0 + inset, x1 = b.x1 - inset, z0 = b.z0 + inset, z1 = b.z1 - inset, pts = [];
  const line = (x, z, X, Z, nx, nz) => { const n = max(1, round(hypot(X - x, Z - z) / step)); for (let i = 0; i < n; i++) pts.push([mix(x, X, i / n), mix(z, Z, i / n), nx, nz]); };
  const arc = (cx, cz, a) => { const n = max(2, round(r * PI / 2 / step)); for (let i = 0; i < n; i++) { const t = a - i / n * PI / 2; pts.push([cx + cos(t) * r, cz + sin(t) * r, cos(t), sin(t)]); } };
  line(x0 + r, z1, x1 - r, z1, 0, 1); arc(x1 - r, z1 - r, PI / 2); line(x1, z1 - r, x1, z0 + r, 1, 0); arc(x1 - r, z0 + r, 0);
  line(x1 - r, z0, x0 + r, z0, 0, -1); arc(x0 + r, z0 + r, -PI / 2); line(x0, z0 + r, x0, z1 - r, -1, 0); arc(x0 + r, z1 - r, -PI);
  return pts;
}

// ---------------------------------------------------------------- a kit: boxes, tubes, slabs and leaves poured into one geometry per material
export const DROP = 0, GROW = 1, PUSH = 2;                                                   // comes down, grows from its base, is pushed in from outside along dir
const memo = new Map(), colour = h => { if (Array.isArray(h)) return h; if (!memo.has(h)) { const c = new THREE.Color(h); memo.set(h, [c.r, c.g, c.b]); } return memo.get(h); };
export class Kit {
  constructor() { this.a = { position: [], normal: [], aIn: [], aBase: [], aDir: [], color: [], aSurf: [] }; this.i = []; this.n = 0; this.dir = [0, 0]; this.at(-9); this.look('#ffffff'); }
  at(t, dur = 0.05, out = 99, mode = DROP, base = 0) { this.when = [t, dur, out, mode]; this.base = base; return this; }
  look(c, rough = 0.7, metal = 0) { this.c = colour(c); this.s = [rough, metal]; return this; }
  v(x, y, z, nx, ny, nz) { const a = this.a; a.position.push(x, y, z); a.normal.push(nx, ny, nz); a.aIn.push(...this.when); a.aBase.push(this.base); a.aDir.push(...this.dir); a.color.push(...this.c); a.aSurf.push(...this.s); return this.n++; }
  quad(p, n) { const m = this.n; for (const q of p) this.v(...q, ...n); this.i.push(m, m + 1, m + 2, m, m + 2, m + 3); return this; }
  box(x, y, z, w, h, d) {
    const a = x - w / 2, b = x + w / 2, c = y - h / 2, e = y + h / 2, f = z - d / 2, g = z + d / 2;
    return this.quad([[a, c, g], [b, c, g], [b, e, g], [a, e, g]], [0, 0, 1]).quad([[b, c, f], [a, c, f], [a, e, f], [b, e, f]], [0, 0, -1]).quad([[b, c, g], [b, c, f], [b, e, f], [b, e, g]], [1, 0, 0])
      .quad([[a, c, f], [a, c, g], [a, e, g], [a, e, f]], [-1, 0, 0]).quad([[a, e, g], [b, e, g], [b, e, f], [a, e, f]], [0, 1, 0]).quad([[a, c, f], [b, c, f], [b, c, g], [a, c, g]], [0, -1, 0]);
  }
  // an upright blade of metal standing on the outline at p, w wide and d deep, seen from three sides
  fin(p, y0, y1, w, d, y2 = y1) {
    const [x, z, nx, nz] = p, tx = nz, tz = -nx, q = (s, o, y) => [x + tx * s * w / 2 + nx * o, y, z + tz * s * w / 2 + nz * o];
    return this.quad([q(-1, d, y0), q(1, d, y0), q(1, d, y1), q(-1, d, y1)], [nx, 0, nz]).quad([q(1, d, y0), q(1, 0, y0), q(1, 0, y1), q(1, d, y1)], [tx, 0, tz]).quad([q(-1, 0, y0), q(-1, d, y0), q(-1, d, y1), q(-1, 0, y1)], [-tx, 0, -tz]);
  }
  slab(pts, y0, y1) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length, n = pts.length;
    for (const [y, up] of [[y1, 1], [y0, -1]]) { const c = this.v(cx, y, cz, 0, up, 0), m = this.n; for (const p of pts) this.v(p[0], y, p[1], 0, up, 0); for (let i = 0; i < n; i++) up > 0 ? this.i.push(c, m + i, m + (i + 1) % n) : this.i.push(c, m + (i + 1) % n, m + i); }
    return this.band(pts, y0, y1);
  }
  band(pts, y0, y1) { const n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], m = this.n; this.v(p[0], y0, p[1], p[2], 0, p[3]); this.v(q[0], y0, q[1], q[2], 0, q[3]); this.v(q[0], y1, q[1], q[2], 0, q[3]); this.v(p[0], y1, p[1], p[2], 0, p[3]); this.i.push(m, m + 1, m + 2, m, m + 2, m + 3); } return this; }
  under(pts, y) { const n = pts.length, c = this.v(pts.reduce((s, p) => s + p[0], 0) / n, y, pts.reduce((s, p) => s + p[1], 0) / n, 0, -1, 0), m = this.n; for (const p of pts) this.v(p[0], y, p[1], 0, -1, 0); for (let i = 0; i < n; i++) this.i.push(c, m + (i + 1) % n, m + i); return this; } // a soffit
  turned(from, x, z, a) { const { position: p, normal: q } = this.a, c = cos(a), s = sin(a); for (let i = from * 3; i < p.length; i += 3) { const X = p[i], Z = p[i + 2], N = q[i], M = q[i + 2]; p[i] = X * c + Z * s + x; p[i + 2] = Z * c - X * s + z; q[i] = N * c + M * s; q[i + 2] = M * c - N * s; } return this; } // what was added since vertex from, turned and set down at x, z
  bar(a, b, r, r2 = r, k = 4) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d) || 1, t = d.map(x => x / l), up = abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const ul = hypot(...u); u = u.map(x => x / ul);
    const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], m = this.n;
    for (let i = 0; i < k; i++) { const c = cos(i / k * PI * 2), s = sin(i / k * PI * 2), n = [0, 1, 2].map(j => u[j] * c + w[j] * s); this.v(a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r, ...n); this.v(b[0] + n[0] * r2, b[1] + n[1] * r2, b[2] + n[2] * r2, ...n); }
    for (let i = 0; i < k; i++) { const p = m + i * 2, q = m + ((i + 1) % k) * 2; this.i.push(p, q, p + 1, q, q + 1, p + 1); }
    return this;
  }
  // a twig out of LEAVES laid along a path: side to side it is w wide, lit as if it were part of the round of the bush (n), dark at its foot. aSurf is its place in the picture
  twig(path, side, w, tile, n, c, foot = 0.3) {
    const k = path.length - 1, u = tile % 2 / 2 + 0.004, v = floor(tile / 2) / 2 + 0.496;
    path.forEach((p, j) => { const t = j / k, g = mix(foot, 1.1, Math.sqrt(t)); this.c = c.map(x => x * g); for (const e of [-1, 1]) { this.s = [u + (e + 1) * 0.246, v - t * 0.492]; this.v(p[0] + side[0] * e * w / 2, p[1] + side[1] * e * w / 2, p[2] + side[2] * e * w / 2, ...n); } });
    for (let j = 0, q = this.n - 2 * k - 2; j < k; j++, q += 2) this.i.push(q, q + 1, q + 3, q, q + 3, q + 2); return this;
  }
  geometry() { const g = new THREE.BufferGeometry(), size = { aIn: 4, aBase: 1, aDir: 2, aSurf: 2 }; for (const [k, v] of Object.entries(this.a)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, size[k] || 3)); g.setIndex(this.i); this.a = null; return g; }
}

// ---------------------------------------------------------------- the pieces
const PALE = '#c9cdca', CONC = '#a9aca8', ALU = '#a67c50', BAND = '#d3c5ab', STONE_C = '#cdbfa6', WOOD_C = '#a8683a', DARK = '#2b3336', TROUGH = '#b3ab9c', SOIL = '#2a2018'; // ALU: bronze-anodised fins and rails. BAND: pale champagne metal at every floor
const STONE = 0.777, WOOD = 0.666, RAW = 0.888;                                                    // these two roughnesses also tell the shader to draw stone blocks, timber boards or concrete as it comes out of its shutters
function build() {
  // a planter: four walls with a rim, soil a hand below it, and two rows of plants leaning out over the long sides (seed 0: only the soil)
  const box = (x, z, w, d, y, h, t, seed) => { solid.at(t, 0.05, 99, GROW, y).look(STONE_C, STONE); for (const e of [-1, 1]) solid.box(x + e * (w / 2 - 0.035), y + h / 2, z, 0.07, h, d).box(x, y + h / 2, z + e * (d / 2 - 0.035), w - 0.14, h, 0.07); solid.look(SOIL, 1).box(x, y + h / 2 - 0.04, z, w - 0.14, h - 0.08, d - 0.14); if (!seed) return;
    const long = w > d, L = max(w, d) - 0.5, W = min(w, d), n = max(2, round(L / 0.45)), pts = []; for (const e of W > 0.9 ? [-1, 1] : [1]) for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * L, c = W > 0.9 ? e * W * 0.24 : 0; pts.push(long ? [x + a, z + c, 0, e] : [x + c, z + a, e, 0]); } planting(leaf, pts, y + h - 0.08, t + 0.03, y, seed); };
  const solid = new Kit(), leaf = new Kit(), g = { position: [], normal: [], aTan: [], aCell: [], aUv: [], aIn: [], aBase: [], aDir: [] }, gi = [], c = { position: [], normal: [], aIn: [], aBase: [], aDir: [], aUp: [] }, ci = [];
  // one unit of curtain wall between outline points p and q. cell: panel, storey, kind (0 a flat, 1 the lobby, 2 the link, 3 a garden floor), seed. Both sides know the width
  const unit = (p, q, y0, h, cell, t) => {
    const m = g.position.length / 3, w = hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / w, tz = (q[1] - p[1]) / w;
    for (const [e, u, y] of [[p, 0, 0], [q, 1, 0], [q, 1, h], [p, 0, h]]) { g.position.push(e[0], y0 + y, e[1]); g.normal.push(e[2], 0, e[3]); g.aTan.push(tx, tz, w); g.aCell.push(...cell); g.aUv.push(u, y); g.aIn.push(t, 0.045, 99, PUSH); g.aBase.push(0); g.aDir.push(-tz, tx); }
    gi.push(m, m + 1, m + 2, m, m + 2, m + 3);
  };
  // clear glass that you see the sky through: the crown and the balustrades
  const clear = (p, q, y0, ya, yb, t) => { const m = c.position.length / 3; for (const [e, y, u] of [[p, y0, 0], [q, y0, 0], [q, yb, 1], [p, ya, 1]]) { c.position.push(e[0], y, e[1]); c.normal.push(e[2], 0, e[3]); c.aIn.push(t, 0.05, 99, GROW); c.aBase.push(y0); c.aDir.push(0, 0); c.aUp.push(u); } ci.push(m, m + 1, m + 2, m, m + 2, m + 3); };

  // in the ground: the pit, forty-eight piles, the raft, the slab at street level
  const { x: PX, z: PZ, y: PY } = PIT; solid.at(-9).look('#6f5f55', 1);
  solid.quad([[-PX, PY, PZ], [PX, PY, PZ], [PX, PY, -PZ], [-PX, PY, -PZ]], [0, 1, 0]).quad([[PX, PY, PZ], [-PX, PY, PZ], [-PX, 0, PZ], [PX, 0, PZ]], [0, 0, -1]).quad([[-PX, PY, -PZ], [PX, PY, -PZ], [PX, 0, -PZ], [-PX, 0, -PZ]], [0, 0, 1])
    .quad([[-PX, PY, PZ], [-PX, PY, -PZ], [-PX, 0, -PZ], [-PX, 0, PZ]], [1, 0, 0]).quad([[PX, PY, -PZ], [PX, PY, PZ], [PX, 0, PZ], [PX, 0, -PZ]], [-1, 0, 0]);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const x = -17.5 + i * 5, z = -12.5 + j * 5, t = 1.42 + (i * 6 + (i % 2 ? 5 - j : j)) * 0.0085; solid.at(t, 0.03, 99, GROW, PY).look(PALE, RAW).bar([x, PY, z], [x, PY + 0.9, z], 0.75, 0.75, 12).look('#8a5a3c', 0.8); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; solid.bar([x + cos(a) * 0.5, PY + 0.8, z + sin(a) * 0.5], [x + cos(a) * 0.5, PY + 2.3, z + sin(a) * 0.5], 0.05); } }
  for (const [x, t] of [[-10.3, 1.88], [10.3, 2.05]]) solid.at(t, 0.08, 99, GROW, PY).look('#a3a5a0', RAW).box(x, PY + 1.55, 0, 20.6, 3.1, 2 * PZ - 0.6);
  solid.at(2.12, 0.07, 99, GROW, PY + 3).look(CONC, RAW); for (const [x, z, w, d] of [[0, PZ - 0.3, 2 * PX, 0.5], [0, -PZ + 0.3, 2 * PX, 0.5], [PX - 0.3, 0, 0.5, 2 * PZ], [-PX + 0.3, 0, 0.5, 2 * PZ]]) solid.box(x, PY / 2 + 1.5, z, w, -PY - 3, d);
  solid.at(2.22, 0.07).look('#b4b6b1', RAW).box(0, -0.12, 0, 2 * PX, 0.34, 2 * PZ);

  // the core: two shafts, one storey-high lift at a time. The east one ends in a small way out to the garden on the roof, clear of the terraces
  for (let n = 1; n <= 44; n++) { solid.at(coreAt(n), 0.03, 99, GROW, level(n)).look(n % 2 ? '#b9bcb7' : '#b1b4af', RAW).box(-5.4, level(n) + FH / 2, 0, 7.8, FH, 8); if (n < 39) solid.box(2.4, level(n) + FH / 2, 0, 7.8, FH, 8); else if (n === 39) solid.box(4.7, level(n) + FH / 2, 0, 2.6, FH, 5); }

  // floor plates and columns
  for (const b of BLADES) {
    const edge = ring(b, 0.25), cols = ring(b, 1.5, RAD - 1.5, 5.5), deep = ring(b, 3.4, 1.8, 6);
    for (let n = 3; n <= b.top + 1; n++) {
      const t = slabAt(n), y = level(n); solid.at(t, 0.03, 99, GROW, y - 0.32).look(n % 2 ? '#c0c3be' : '#b8bbb6', RAW).slab(edge, y - 0.32, y);
      if (n <= b.top) { solid.at(t + 0.022, 0.012, 99, GROW, y).look(CONC, RAW); for (const p of cols) solid.box(p[0], y + 1.5, p[1], 0.55, FH - 0.32, 0.55); }
    }
    solid.at(2.6, 0.06, 99, GROW, 0).look('#c3c5c0', 0.6); for (const p of deep) solid.bar([p[0], 0, p[1]], [p[0], level(3) - 0.3, p[1]], 0.55, 0.55, 16); // the lobby stands on round columns
    const face = ring(b), n = face.length, hung = (l, i, k) => b === A && i < 4 ? 5.32 - l * 0.0025 + i * 0.004 : glassAt(l) + i / k * 0.11 + 0.012 * (i * 7 % 5) / 5; // the bays behind the hoist wait until it has gone
    for (let l = 3; l <= b.top; l++) {
      const belt = l === b.belt || l === b.belt + 1, pts = belt ? ring(b, SETBACK) : face, k = pts.length;
      for (let i = 0; i < k; i++) unit(pts[i], pts[(i + 1) % k], level(l), FH, [i, l, belt ? 3 : 0, b.k], hung(l, i, k));
      if (!belt) for (let i = 0; i < n; i += 3) { solid.dir = [face[i][2], face[i][3]]; solid.at(hung(l, i, n), 0.045, 99, PUSH).look(ALU, 0.34, 0.85).fin(face[i], level(l), level(l + 1), 0.17, 0.46); }
      if (!belt) { solid.dir = [0, 0]; solid.at(glassAt(l) + 0.12, 0.03, 99, GROW, level(l) - 0.36).look(BAND, 0.3, 0.55).band(ring(b, -0.1), level(l) - 0.36, level(l) + 0.04); }
      solid.dir = [0, 0];
    }
    // the sky garden: two open storeys, each with a trough of soil all the way round at its edge. The glass stands behind the plants, so nothing grows through it, and the trees end under the floor above
    { const y = level(b.belt), t = glassAt(b.belt) + 0.3, off = d => face.map(([x, z, nx, nz]) => [x - nx * d, z - nz * d, nx, nz]), flat = (P, Q, y) => { for (let i = 0; i < n; i++) { const a = P[i], c = P[(i + 1) % n], d = Q[(i + 1) % n], e = Q[i]; solid.quad([[a[0], y, a[1]], [c[0], y, c[1]], [d[0], y, d[1]], [e[0], y, e[1]]], [0, 1, 0]); } };
      const [lip, o, oi, ii, ic] = [-0.12, 0.04, 0.1, 0.74, 0.8].map(off), back = P => P.map(([x, z, nx, nz]) => [x, z, -nx, -nz]).reverse(), rail = off(0.86);
      solid.at(t - 0.2, 0.05).look(BAND, 0.35, 0.4).under(ring(b, -0.12), y - 0.36).look(WOOD_C, WOOD).under(ring(b, -0.1), y + 2 * FH - 0.37).under(ring(b, -0.1), y + FH - 0.37).look(BAND, 0.35, 0.4); for (const h of [0, FH, 2 * FH]) solid.band(lip, y + h - 0.36, y + h + 0.05); flat(lip, o, y + 0.05); flat(lip, o, y + FH + 0.05);
      for (const f of [0, 1]) { const Y = y + f * FH, top = Y + 0.62, T = t + f * 0.03; solid.at(T - 0.15, 0.05, 99, GROW, Y).look(TROUGH, 0.85).band(o, Y, top).band(back(ic), Y, top).band(back(oi), top - 0.09, top).band(ii, top - 0.09, top); flat(o, oi, top); flat(ii, ic, top); solid.look(SOIL, 1); flat(oi, ii, top - 0.08);
        for (let i = 0; i < n; i++) clear(rail[i], rail[(i + 1) % n], Y, Y + 1.15, Y + 1.15, T);
        const at = (d, step) => ring(b, 0, RAD, step).map(([x, z, nx, nz]) => [x - nx * d, z - nz * d, nx, nz]); planting(leaf, at(0.5, 0.46), top - 0.08, T, Y, f + 2 * b.k); trailing(leaf, at(0, 0.42), top, T + 0.03, Y + FH, f + 2 * b.k);
        at(0.42, 2.75).forEach((p, i) => { if (i % 2) tree(leaf, solid, [p[0], top - 0.1, p[1]], 2.05 + (i * 7 % 5) * 0.07, i + 40 * b.k + 17 * f, T, 3); }); } }
    // the lobby, set back under the blade
    const low = ring(b, 2.6, 2.4); for (let i = 0; i < low.length; i++) unit(low[i], low[(i + 1) % low.length], 0, 2 * FH - 0.3, [i, 1, 1, b.k], 5.22 + i / low.length * 0.08);
    solid.at(5.2, 0.05).look(STONE_C, STONE).band(ring(b, -0.16), 2 * FH - 1.15, 2 * FH + 0.02).look(WOOD_C, WOOD).under(ring(b, -0.1), 2 * FH - 1.1);
    for (let i = 0; i < n; i += 3) { const p = face[i], x = p[0] - p[2] * 0.4, z = p[1] - p[3] * 0.4, m = solid.n; solid.at(5.16 + i / n * 0.05, 0.06, 99, GROW, 0).look(STONE_C, STONE).box(0, FH - 0.55, 0, 0.95, 2 * FH - 1.1, 1).turned(m, x, z, Math.atan2(p[2], p[3])); } // stone piers under every fin
  }
  // the narrow glass link between the blades: the stair, just in front of the core, whose bare concrete stood in the gap before
  for (let l = 3; l <= 38; l++) { unit([-1.05, 4.06, 0, 1], [1.05, 4.06, 0, 1], level(l), FH, [0, l, 2, 0], glassAt(l) + 0.07); unit([1.05, -4.06, 0, -1], [-1.05, -4.06, 0, -1], level(l), FH, [0, l, 2, 1], glassAt(l) + 0.07); }
  unit([-3.6, 5.2, 0, 1], [3.6, 5.2, 0, 1], 0, 2 * FH - 0.3, [0, 1, 1, 2], 5.26); unit([3.6, -5.2, 0, -1], [-3.6, -5.2, 0, -1], 0, 2 * FH - 0.3, [0, 1, 1, 3], 5.26);

  // a terrace for every three-bedroom flat: on the garden roof of the shorter blade, and one above the other over it. Its size is the one in layouts.mjs
  { const r = FLATS['three-bed'].rooms.find(q => q.out), w = r.x1 - r.x0, z1 = A.z1 - RAD, z0 = z1 - (r.z1 - r.z0), x0 = A.x1 - 0.1, x1 = A.x1 + w;
    for (const l of FLATS['three-bed'].floors) { const y = level(l) + 0.05, t = glassAt(l) + 0.09; solid.at(t, 0.05).look('#d3d1c9', 0.7).box((x0 + x1) / 2, y - 0.16, (z0 + z1) / 2, x1 - x0, 0.32, z1 - z0); const e = [[x0, z0, 0, -1], [x1, z0, 0, -1], [x1, z0, 1, 0], [x1, z1, 1, 0], [x1, z1, 0, 1], [x0, z1, 0, 1]];
      for (let i = 0; i < 6; i += 2) { clear(e[i + 1], e[i], y, y + 1.15, y + 1.15, t + 0.03); solid.look(ALU, 0.34, 0.85).bar([e[i][0], y + 1.17, e[i][1]], [e[i + 1][0], y + 1.17, e[i + 1][1]], 0.035); } for (const z of [z1 - 1.2, z0 + 1.2]) box(x1 - 0.42, z, 0.55, 1.9, y, 0.5, t + 0.03, l); } }

  // the crown: clear glass between tall fins, rising to the south, with the plant hidden behind it
  const top = ring(A), N = top.length;
  for (let i = 0; i < N; i++) { const p = top[i], q = top[(i + 1) % N], t = 5.28 + i / N * 0.12; clear(p, q, ROOF, crownAt(p[1]), crownAt(q[1]), t); if (i % 3 === 0) { solid.at(t, 0.05, 99, GROW, ROOF).look(ALU, 0.34, 0.85).fin(p, ROOF, crownAt(p[1]) + 0.5, 0.26, 0.6); } else solid.at(t, 0.05, 99, GROW, ROOF).look(ALU, 0.34, 0.85).fin(p, ROOF, crownAt(p[1]), 0.1, 0.26); solid.at(t + 0.03, 0.04).look(ALU, 0.34, 0.85).bar([p[0], crownAt(p[1]), p[1]], [q[0], crownAt(q[1]), q[1]], 0.3, 0.3, 6); for (const k of [0.33, 0.66]) solid.bar([p[0], mix(ROOF, crownAt(p[1]), k), p[1]], [q[0], mix(ROOF, crownAt(q[1]), k), q[1]], 0.09); }
  solid.at(5.2, 0.05, 99, GROW, ROOF - 0.7).look(BAND, 0.3, 0.55).band(ring(A, -0.14), ROOF - 0.7, ROOF + 0.25); solid.at(5.24, 0.05, 99, GROW, ROOF).look('#7d8687', 0.7, 0.2).box(-9, ROOF + 1.8, 1, 9, 3.6, 9);
  // the garden on the east blade
  const roof = ring(B); solid.at(5.2, 0.05, 99, GROW, DECK - 0.7).look(BAND, 0.3, 0.55).band(ring(B, -0.14), DECK - 0.7, DECK + 0.25).at(5.2, 0.05, 99, GROW, DECK).look(WOOD_C, WOOD).slab(ring(B, 0.3), DECK, DECK + 0.08);
  roof.forEach((p, i) => clear(p, roof[(i + 1) % roof.length], DECK, DECK + 1.5, DECK + 1.5, 5.3)); solid.at(5.28, 0.05, 99, GROW, DECK).look('#8d8f8a', 0.9);
  for (const [x, z, w, d] of [[9.5, 11.2, 9, 1.3], [15, 3, 1.3, 9], [9, -5.8, 8, 1.3]]) box(x, z, w, d, DECK + 0.08, 0.7, 5.3, 50 + x);
  [[6.5, 11], [12, 11], [15, 0], [15, 6], [8, -5.8]].forEach(([x, z], i) => tree(leaf, solid, [x, DECK + 0.6, z], 5.2, 70 + i, 5.38, 5));
  solid.at(5.3, 0.05, 99, GROW, DECK).look(ALU, 0.4, 0.7); for (let i = 0; i < 9; i++) solid.box(9, DECK + 3, -1.5 + i * 0.75, 6, 0.18, 0.09); for (const [x, z] of [[6.2, -1.5], [11.8, -1.5], [6.2, 4.5], [11.8, 4.5]]) solid.box(x, DECK + 1.5, z, 0.12, 3, 0.12);

  // street level: canopy, trees, benches of pale stone
  solid.at(5.32, 0.05).look(WOOD_C, WOOD).box(0, 4.02, 8.6, 8.9, 0.1, 7.3).look(ALU, 0.34, 0.85).box(0, 4.2, 8.6, 9, 0.26, 7.4); for (const x of [-3.9, 3.9]) solid.look(DARK, 0.4, 0.6).bar([x, 0, 11.8], [x, 4, 11.8], 0.09, 0.09, 8);
  // the entrance: a bronze portal with two pairs of doors, clipped trees either side of it, and a forecourt of big pale slabs
  solid.at(5.2, 0.05).look(STONE_C, STONE); for (const s of [1, -1]) solid.box(0, 6.05, s * 5.1, 7.4, 1.15, 0.5);
  solid.at(5.3, 0.05, 99, GROW, 0).look(ALU, 0.34, 0.85).box(-1.75, 1.6, 5.35, 0.18, 3.2, 0.5).box(1.75, 1.6, 5.35, 0.18, 3.2, 0.5).box(0, 3.28, 5.35, 3.68, 0.2, 0.5); for (const x of [-1.6, -0.82, -0.04, 0.04, 0.82, 1.6]) solid.box(x, 1.55, 5.3, 0.07, 3.1, 0.08); solid.box(0, 0.12, 5.3, 3.4, 0.2, 0.08); for (const x of [-0.95, -0.17, 0.17, 0.95]) solid.bar([x, 0.8, 5.42], [x, 1.9, 5.42], 0.03);
  solid.at(5.1, 0.05).look(STONE_C, STONE).box(0, 0.03, 12.4, 13, 0.1, 13.6).look(DARK, 0.8).box(0, 0.09, 6.6, 3.2, 0.03, 1.5);
  for (const x of [-3, 3]) { box(x, 6.4, 0.95, 0.95, 0, 0.9, 5.33, 0); solid.at(5.35, 0.05, 99, GROW, 0).look('#5a5044', 0.95).bar([x, 0.8, 6.4], [x, 1.5, 6.4], 0.035, 0.03, 6); ball(leaf, [x, 1.75, 6.4], 0.5, 70, 5.4); }
  for (const x of [-4.3, 4.3]) { solid.at(5.34, 0.05, 99, GROW, 0).look(STONE_C, STONE).box(x, 0.24, 14.6, 0.9, 0.48, 4.6).look(WOOD_C, WOOD).box(x, 0.52, 14.6, 0.84, 0.08, 4.4); }
  [[-12, 14.5], [-20, 13], [-6, 17.5], [22, 16.5], [-24, 2], [-24, -8], [-23, -18], [22.5, -14], [12, -17.5], [2, -18.5], [-9, -24], [6, -28], [-18, -32], [18, -30], [26, -24]].forEach(([x, z], i) => tree(leaf, solid, [x, 0, z], 8 + (i * 7 % 5), i + 9, 5.42 + i * 0.008, 6));
  for (const [x, z, w, d] of [[-9, 18.6, 7, 1.6], [13, 18.8, 8, 1.6], [-26, 8, 1.6, 7]]) box(x, z, w, d, 0, 0.6, 5.4, 80 + x);

  const geo = (o, idx, sizes) => { const q = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(o)) q.setAttribute(k, new THREE.Float32BufferAttribute(v, sizes[k] || 3)); q.setIndex(idx); return q; };
  return { solid: solid.geometry(), leaf: leaf.geometry(), glass: geo(g, gi, { aTan: 3, aCell: 4, aUv: 2, aIn: 4, aBase: 1, aDir: 2 }), clear: geo(c, ci, { aIn: 4, aBase: 1, aDir: 2, aUp: 1 }) };
}
// four twigs drawn on one square: big leaves, small leaves, grass, and one that hangs. Greys, the plant gives the green. The root is at the bottom of each
function LEAVES() {
  const S = 512, H = S / 2, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), x = cv.getContext('2d', { willReadFrequently: true }), R = dice(11), tone = v => `rgb(${v * 0.98},${v},${v * 0.86})`;
  const leaf = (a, b, turn, l, w, v) => { x.save(); x.translate(a, b); x.rotate(turn); for (const [side, k] of [[1, 1], [-1, 0.78]]) { x.fillStyle = tone(v * k); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w * side, -l * 0.42, 0, -l); x.fill(); } x.strokeStyle = tone(min(255, v * 1.16)); x.lineWidth = l > 24 ? 1.1 : 0.6; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -l * 0.9); x.stroke(); x.restore(); };
  const stem = (turn, len, bend, gap, l, w, lo, hi, open) => { let a = 0, b = -2, t = turn; const pts = []; for (let d = 0; d < len; d += gap) { pts.push([a, b, t, d / len]); a += sin(t) * gap; b -= cos(t) * gap; t += bend * gap / len + (R() - 0.5) * 0.08; } x.strokeStyle = '#77705c'; x.lineWidth = 1.8; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); pts.forEach(([a, b, t, q], i) => { if (q > 0.1) leaf(a, b, t + (i % 2 ? 1 : -1) * (open + R() * 0.4) * (1 - q * 0.5), l * (0.75 + R() * 0.45) * (1.05 - q * 0.35), w * (0.85 + R() * 0.3), mix(lo, hi, R())); }); };
  [() => { for (const [n, lo, hi] of [[8, 70, 115], [8, 120, 185], [6, 165, 235]]) for (let i = 0; i < n; i++) stem((i / (n - 1) - 0.5) * 1.15 + (R() - 0.5) * 0.15, 160 + R() * 55, (R() - 0.5) * 0.5, 15, 34, 12, lo, hi, 0.75); },
    () => { for (const [n, lo, hi] of [[12, 75, 120], [12, 125, 190], [9, 165, 235]]) for (let i = 0; i < n; i++) stem((i / (n - 1) - 0.5) * 1.2 + (R() - 0.5) * 0.12, 165 + R() * 60, (R() - 0.5) * 0.4, 7, 15, 6, lo, hi, 0.8); },
    () => { for (let i = 0; i < 120; i++) { const f = (R() - 0.5) * 24, e = (R() + R() - 1) * 120, h = 130 + R() * 105 - abs(e) * 0.35, v = 85 + i + R() * 40; x.fillStyle = tone(min(240, v)); x.beginPath(); x.moveTo(f - 1.7, 0); x.quadraticCurveTo(f + e * 0.15, -h * 0.75, f + e, -h); x.quadraticCurveTo(f + e * 0.15 + 3, -h * 0.72, f + 1.7, 0); x.fill(); } },
    () => { for (const [n, lo, hi] of [[5, 80, 130], [5, 135, 225]]) for (let i = 0; i < n; i++) { x.save(); x.translate((i / (n - 1) - 0.5) * 130 + (R() - 0.5) * 20, 0); stem((R() - 0.5) * 0.2, i % 2 ? 235 : 150 + R() * 60, (R() - 0.5) * 0.3, 10, 21, 10, lo, hi, 1.7); x.restore(); } }
  ].forEach((draw, i) => { x.save(); x.beginPath(); x.rect(i % 2 * H + 1, floor(i / 2) * H + 1, H - 2, H - 2); x.clip(); x.translate((i % 2 + 0.5) * H, (floor(i / 2) + 1) * H); draw(); x.restore(); });
  const d = x.getImageData(0, 0, S, S).data; for (let i = 0; i < d.length; i += 4) if (!d[i + 3]) d[i] = d[i + 1] = d[i + 2] = 130; // no dark rim round a leaf when it is drawn small
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// what grows here: which twig, how high and wide (m), how many twigs, how far they lean out (radians), the green. Never one green: some olive, some grey, a little dark red
const PLANTS = [[0, 0.66, 0.62, 9, 0.95, [0.2, 0.29, 0.1]], [1, 0.52, 0.55, 10, 1.05, [0.16, 0.25, 0.1]], [0, 0.98, 0.72, 10, 0.6, [0.14, 0.22, 0.09]], [2, 0.8, 0.8, 7, 0.6, [0.25, 0.28, 0.13]], [1, 0.62, 0.55, 9, 0.95, [0.28, 0.33, 0.22]], [0, 0.8, 0.66, 10, 0.75, [0.23, 0.32, 0.11]], [1, 0.72, 0.6, 10, 0.8, [0.22, 0.3, 0.09]], [2, 0.6, 0.7, 7, 0.8, [0.24, 0.31, 0.13]], [0, 0.56, 0.55, 8, 1, [0.21, 0.1, 0.085]]];
const unitOf = v => { const l = hypot(...v) || 1; return v.map(x => x / l); };
// a bush: every twig starts in the soil at p. One in three stands up, the rest lean out all round, so that it is full from the street and from above
function bush(k, p, [tile, h, w, n, lean, c], R) { const a0 = R() * 6, big = 0.85 + R() * 0.35; for (let i = 0; i < n; i++) { const a = a0 + i * 2.4 + R() * 0.5, l = i % 3 ? lean * (0.55 + R() * 0.55) : lean * 0.25 * R(), L = h * big * (i % 3 ? 0.8 + R() * 0.3 : 0.85 + R() * 0.25), x = cos(a), z = sin(a), s = sin(l), u = cos(l), at = (q, drop) => [p[0] + x * (0.05 + s * L * q), p[1] - 0.02 + u * L * q - drop, p[2] + z * (0.05 + s * L * q)], g = 0.75 + R() * 0.5; k.twig([at(0, 0), at(0.55, 0), at(1, s * L * 0.16)], unitOf([-z, (R() - 0.5) * 0.4, x]), w * big * (0.85 + R() * 0.3), tile, unitOf([x * (0.35 + s), 0.75, z * (0.35 + s)]), c.map(v => v * g)); } }
// plants along a bed, in drifts of three to six of a kind
function planting(k, pts, y, t, base, seed) { const R = dice(seed * 131 + 7); k.at(t, 0.07, 99, GROW, base); let kind, left = 0; for (const p of pts) { if (!left--) { const was = kind; do kind = PLANTS[floor(R() * PLANTS.length)]; while (kind === was); left = 2 + floor(R() * 4); } const j = (R() - 0.5) * 0.22; bush(k, [p[0] + p[2] * j, y, p[1] + p[3] * j], kind, R); } }
// what hangs: it starts in the soil behind the rim, lies over it and falls down the front of the trough. It comes from the top, so base is over it
function trailing(k, pts, y, t, base, seed) { const R = dice(seed * 57 + 3); k.at(t, 0.08, 99, GROW, base); let left = 0, long = 0, g = 1; for (const [x, z, nx, nz] of pts) { if (!left--) { long = long ? 0 : 0.35 + R() ** 1.6 * 1.05; left = long ? 1 + floor(R() * 7) : 2 + floor(R() * 7); g = 0.85 + R() * 0.4; } if (!long) continue; for (let i = 0; i < 2; i++) { const L = long * (0.45 + R() * 0.65) * (left ? 1 : 0.6), m = (R() - 0.5) * 0.4, out = 0.13 + i * 0.05, q = (o, d) => [x + nx * o - nz * m, y + d, z + nz * o + nx * m]; k.twig([q(-0.24, -0.08), q(-0.04, 0.05 + i * 0.05), q(out - 0.03, 0.02), q(out + 0.03, -L * 0.45), q(out, -L)], [-nz, (R() - 0.5) * 0.25, nx], 0.5 + R() * 0.2, 3, unitOf([nx, 0.6, nz]), [0.17, 0.235, 0.1].map(v => v * g * (0.8 + R() * 0.3)), 0.6); } } }
// a clipped ball on a stem
function ball(k, p, r, n, t) { const R = dice(n); k.at(t, 0.07, 99, GROW, 0); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - y * y), a = i * 2.4, d = [cos(a) * q, y, sin(a) * q], s = unitOf([-d[2] + 0.01, (R() - 0.5) * 0.8, d[0]]), g = 0.8 + R() * 0.4; k.twig([[...p], p.map((v, j) => v + d[j] * r * (0.94 + R() * 0.1))], s, r * 1.1, 1, d, [0.16, 0.26, 0.11].map(v => v * g), 0.05); } }
function tree(k, bark, at, h, seed, t, thick) { // thick: twigs on every branch tip
  const R = dice(seed * 977 + 5), tips = []; bark.at(t, 0.12, 99, GROW, at[1]).look('#5a5044', 0.95);
  const limb = (a, dir, len, r, n) => { const b = [0, 1, 2].map(i => a[i] + dir[i] * len); bark.bar(a, b, r, r * 0.68, n > 2 ? 6 : 3); if (n < 2) tips.push(b, [0, 1, 2].map(i => mix(a[i], b[i], 0.5))); if (!n) return;
    for (let i = 0; i < 3; i++) { const s = i / 3 * PI * 2 + R() * 1.2, o = 0.42 + R() * 0.4, d = [dir[0] + cos(s) * o, dir[1] * 0.9 + 0.12 + R() * 0.12, dir[2] + sin(s) * o], l = hypot(...d); limb([0, 1, 2].map(j => mix(a[j], b[j], 0.72 + 0.28 * i / 3)), d.map(x => x / l), len * (0.62 + R() * 0.16), r * 0.6, n - 1); } };
  limb(at, [0.02, 1, 0.01], h * 0.34, h * 0.014, 3); k.at(t + 0.04, 0.12, 99, GROW, at[1] + h * 0.3);
  // the crown: a loose clump of twigs round every branch tip, lying every way, darker towards the middle and below, and lit as one round thing
  const mid = [at[0], at[1] + h * 0.66, at[2]], c = [[0.25, 0.36, 0.13], [0.3, 0.38, 0.13], [0.2, 0.31, 0.13]][seed % 3], some = () => (R() + R() + R() - 1.5) * h * 0.085;
  for (const p of tips) for (let i = 0; i < thick; i++) { const q = [p[0] + some(), p[1] + some() * 0.8, p[2] + some()], o = q.map((v, j) => (v - mid[j]) / h * 3), y = R() * 2 - 1, a = R() * 6.3, e = Math.sqrt(1 - y * y), d = unitOf([cos(a) * e + o[0] * 0.5, y + 0.25, sin(a) * e + o[2] * 0.5]), L = (0.1 + h * 0.038) * (0.8 + R() * 0.45), s = unitOf([-d[2] + 0.01, (R() - 0.5) * 1.2, d[0]]), g = (0.8 + R() * 0.4) * clamp(0.6 + hypot(...o) * 0.22 + o[1] * 0.28, 0.4, 1.15);
    k.twig([q.map((v, j) => v - d[j] * L), q.map((v, j) => v + d[j] * L)], s, L * 2, 0, unitOf([o[0] + d[0] * 0.4, o[1] + 0.55, o[2] + d[2] * 0.4]), c.map(v => v * g), 0.6); }
}
// ---------------------------------------------------------------- shader pieces shared by every material
const AZ_DAY = -1.12, AZ_DUSK = -2.45;                                                // where the sun stands, in radians from south, east positive: south-west by day, north-west at midsummer dusk
const G_SKY = `uniform sampler2D uDay, uDusk; uniform float uNight, uPaper, uWipe; uniform vec3 uPick; uniform float uReal; uniform sampler2D uSky, uEve, uGrain;
  const vec3 EVE = vec3(.4, .41, .5); // how much of the evening is left
  vec3 openSky(sampler2D m, vec3 d, float az, float lod) { vec3 t = textureLod(m, vec2(.6 + (atan(d.x, d.z) - az) / 6.28318, clamp(asin(clamp(d.y, -1., 1.)) / 1.5708, .01, .99)), lod).rgb; return t * t * 8.; }
  // the brightest of the afterglow is held back: from the north and east the glass mirrors it, and it burned out
  vec3 skyAt(vec3 d, float lod) { vec3 a = openSky(uDay, d, ${(AZ_DAY + 0.227).toFixed(3)}, lod) /* turned 13 degrees, so that the big cloud, not the gap beside it, is in the south front when the page opens */, b = openSky(uDusk, d, ${AZ_DUSK.toFixed(3)}, lod) * EVE; b /= 1. + 1.6 * max(0., max(b.r, max(b.g, b.b)) - .35); return mix(mix(a, b, uNight), vec3(.79, .835, .835), uPaper * .92); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 k = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 4375.5); return mix(mix(k.x, k.y, f.x), mix(k.z, k.w, f.x), f.y); }
  // the haze at the horizon, read off the same photo: bright towards the sun, blue-grey away from it
  vec3 air(vec3 d) { vec2 h = normalize(d.xz); float a = max(0., dot(h, vec2(${sin(AZ_DAY).toFixed(3)}, ${cos(AZ_DAY).toFixed(3)}))), b = max(0., dot(h, vec2(${sin(AZ_DUSK).toFixed(3)}, ${cos(AZ_DUSK).toFixed(3)})));
    return mix(mix(mix(vec3(.33, .44, .56), vec3(.66, .77, .86), a * a), mix(vec3(.036, .036, .064), vec3(.125, .066, .084), pow(b, 6.)) + (vec3(.03, .018, .032) + vec3(.27, .1, .02) * pow(b, 5.)) * exp(-abs(d.y) * 24.), uNight), vec3(.79, .835, .835), uPaper * .92); }
  // the sky you look at is the photo the glass mirrors, drawn three times smaller than life so that whole clouds fit into the long lens.
  // By day it goes round three times. At dusk there is only one sunset, so past its far side it turns back on itself
  vec3 sky(vec3 d) { if (uReal > .5) return skyAt(d, 0.); float up = asin(clamp(d.y, 0., 1.)), y = up * 3.8197, a = atan(d.x, d.z), e = mod(a - ${AZ_DUSK.toFixed(3)} + 3.14159, 6.28318) - 3.14159, x = abs(e) * .47746; y = .985 * y / pow(1. + pow(y, 6.), .1667); if (x > .5) x = .25 + abs(mod(x - .5, .5) - .25);
    vec3 day = vec3(0.), eve = vec3(0.); if (uNight < 1.) day = textureLod(uSky, vec2(.6 + (a - ${AZ_DAY.toFixed(3)}) * .47746, y), 0.).rgb; if (uNight > 0.) eve = textureLod(uEve, vec2(.6 + sign(e) * x, y), 0.).rgb; day *= day * 3.; eve *= eve * 1.3 * EVE; eve /= 1. + 1.5 * max(0., max(eve.r, max(eve.g, eve.b)) - .16);
    return mix(mix(mix(air(d), day, smoothstep(-.01, .07, up)), mix(air(d), eve, smoothstep(-.005, .085, up)), uNight), vec3(.79, .835, .835), uPaper * .92); }
  float h1(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`;
const V_HEAD = `attribute vec4 aIn; attribute float aBase; attribute vec2 aDir; attribute vec4 iT; uniform float uP; varying vec3 vAt; varying float vAge;`; // iT: only for what site.js draws once per floor: when that floor is poured, when its front starts, its height, its number
const V_MOVE = `{ vec4 I = aIn; float foot = aBase; if (iT.x > 0.) { I.x += I.x > 500. ? iT.y - 1000. : iT.x; I.z += I.z > 500. ? iT.y - 1000. : iT.x; foot += iT.z; transformed.y += iT.z; } vAge = uP - I.x; float a = clamp((uP - I.x) / I.y, 0., 1.), b = clamp((uP - I.z) / .05, 0., 1.), e = 1. - pow(1. - a, 3.);
  if (aIn.w < .5) transformed.y += ((1. - e) * 7. + b * b * 9.) * (iT.x > 0. ? .08 : 1.); else if (aIn.w < 1.5) transformed.y = foot + (transformed.y - foot) * min(e, 1. - b); else { transformed.xz += aDir * (1. - e) * .7; transformed.y += (1. - e) * (1. - e) * 1.3; } // a panel is set down onto its bracket from just outside: it never hangs in the air away from the building
  if (uP < I.x || b >= 1. || (iT.x > 0. && aDir.y > 0. && mod(iT.w + aDir.x, aDir.y) > .5)) transformed = vec3(0., -400., 0.); } vAt = transformed;`;
// the two materials that need a pattern, in the tower's own metres: ashlar from a photographed slab, and boards. Both fade to their average when they get too small to draw
const MADE = `if (vAt.y > 6.7 && vAt.y < 142. && vSurf.y > .3) { vec2 half_ = vec2(8., 11.), a = abs(vAt.xz - vec2(vAt.x < 0. ? -9. : 9., vAt.x < 0. ? -3. : 3.)) - half_ + ${RAD}.; float out_ = length(max(a, 0.)) + min(max(a.x, a.y), 0.) - ${RAD}., h = fract(vAt.y / 3.3) * 3.3; // how far it stands off the glass
    float bar = step(.05, h) * step(h, 2.93); // a fin, not the band across it
    diffuseColor.rgb *= mix(1., mix(.45, 1., smoothstep(-.02, .34, out_)) * (1. - .4 * exp(-max(0., 2.94 - h) * 3.)), bar) * (.92 + .16 * h1(vec3(floor(vAt.y / 3.3), floor(vAt.xz * .4)))); }
  { vec3 fw = fwidth(vAt); float far = smoothstep(.1, .5, max(fw.x, max(fw.y, fw.z))); if (abs(vSurf.x - ${STONE}) < .004) { vec3 an = abs(normalize(cross(dFdx(vAt), dFdy(vAt)))); vec2 q = an.y > .6 ? vAt.xz : vec2(an.x > an.z ? vAt.z : vAt.x, vAt.y); float g = texture2D(uGrain, q / vec2(6., 3.6)).r; diffuseColor.rgb *= mix(.62 + .76 * g, 1., far); }
  else if (abs(vSurf.x - ${WOOD}) < .004) { float b = vAt.x / .16, w = h1(vec3(floor(b), floor(vAt.z / 2.6 + h1(vec3(floor(b), 2., 5.))), 3.)), gap = smoothstep(.0, .12, abs(fract(b) - .5) * -2. + 1.); diffuseColor.rgb *= mix((.72 + .5 * w) * mix(.4, 1., gap), 1., far); }
  // while it is being built: concrete shows its boards, its tie holes, the joint at every pour and the rain on it, and is dark while it is wet. Inside the frame it gets dark, and warm where the work lights hang. All of it is gone when the last lorry leaves
  float site = 1. - smoothstep(5.3, 5.6, uP); if (site > 0.) { vec3 was = diffuseColor.rgb, an = abs(normalize(cross(dFdx(vAt), dFdy(vAt)))); float up = step(.6, an.y);
    if (abs(vSurf.x - ${RAW}) < .004) { vec2 q = up > .5 ? vAt.xz : vec2(an.x > an.z ? vAt.z : vAt.x, vAt.y); float fine = smoothstep(.05, .22, max(fw.x, max(fw.y, fw.z))), st = n2(q * vec2(.33, .21) + 3.) * .6 + n2(q * vec2(1.9, .35)) * .4, c = .74 + .4 * st;
      if (up < .5) { float bd = q.y / .3, hb = h1(vec3(floor(bd), floor(q.x / 2.4), 7.)), pour = abs(fract(q.y / 3.3 + .5) - .5) * 3.3; c *= mix((.88 + .22 * hb) * mix(.8, 1., smoothstep(0., .1, .5 - abs(fract(bd) - .5))), 1., fine); c *= 1. - .42 * (1. - smoothstep(.03, .07 + fw.y, pour)); c *= .92 + .16 * h1(vec3(floor(q.y / 3.3), 3., 9.));
        vec2 th = (fract(q / vec2(1.2, 1.1)) - .5) * vec2(1.2, 1.1); c *= 1. - .6 * (1. - smoothstep(.05, .06 + fw.y, length(th))) * (1. - smoothstep(.08, .3, fw.y)); c *= 1. - .3 * smoothstep(.62, .9, n2(vec2(q.x * 2.6, q.y * .16))) ; } else c *= .82 + .3 * n2(q * 1.3);
      diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.25)) * vec3(1.02, .99, .94) * c * .72 * mix(.6, 1., smoothstep(.01, .13, vAge)); }
    if (vAt.y > .2 && vAt.y < 140. && max(was.r, was.g) < 1.2) { float n = floor(vAt.y / 3.3 + .02) + 1., roof = smoothstep(0., .02, uP - 2.72 - n * .046) * step(vAt.x < 0. ? n : n + 4., 42.); vec2 a = vec2(8., 11.) - abs(vAt.xz - vec2(vAt.x < 0. ? -9. : 9., vAt.x < 0. ? -3. : 3.)); float in_ = min(a.x, a.y), deep = smoothstep(-.4, 5., in_) * roof, h = fract(vAt.y / 3.3 + .02) * 3.3;
      diffuseColor.rgb *= 1. - deep * (.62 + .16 * smoothstep(1.4, 2.9, h)); vWork = roof * step(-.3, in_) * smoothstep(-.34, -.28, uP - 3.62 - (n - 3.) * .042) * (.35 + .65 * smoothstep(3.2, 0., length(vec2(fract(vAt.x / 4.5) - .5, fract(vAt.z / 4.5) - .5)) * 4.5)) * (.5 + .5 * h / 3.); }
    diffuseColor.rgb = mix(was, diffuseColor.rgb, site); vWork *= site; } }`;
// a neighbour that comes between you and the tower goes down as you turn, to under the line from your eye to the tower's foot, and up again when you are past. Where it stands stays to be seen. Only a function of where the camera is.
// aSpot: middle, radius and height of the building. uAside: half the width to keep clear, and how low they go: 1 to the line of sight, 0 flat (the hole in the ground is looked into from above)
const ASIDE = `{ float D = length(cameraPosition.xz); if (D > 1.) { vec2 u = cameraPosition.xz / D; float on = dot(aSpot.xy, u), off = abs(aSpot.x * u.y - aSpot.y * u.x) - aSpot.z - uAside.x * max(0., 1. - on / D);
  float low = (1. - smoothstep(4., 46., off)) * smoothstep(-aSpot.z - 10., 0., on) * (1. - smoothstep(D + aSpot.z, D + aSpot.z + 40., on)) * smoothstep(40., 72., D); transformed.y *= mix(1., min(1., max(2., (cameraPosition.y - 3.) * (on - aSpot.z) / D * uAside.y) / aSpot.w), low); } }`;
function patch(m, U, { tint = '', kit = true, surf = false, glow = '', head = '', move = '' } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${kit ? V_HEAD : 'varying vec3 vAt;'}${head}${surf ? 'attribute vec2 aSurf; varying vec2 vSurf;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${kit ? V_MOVE : 'vAt = position;'}${move}\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;${surf ? 'vSurf = aSurf;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld, vAt; uniform float uP;\n${G_SKY}\n${surf ? 'varying vec2 vSurf; varying float vAge; float vWork = 0.;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${kit ? 'if (vAt.y > uWipe) discard;' : ''}\n${tint}`)
      .replace('#include <roughnessmap_fragment>', surf ? 'float roughnessFactor = vSurf.x;' : '#include <roughnessmap_fragment>').replace('#include <metalnessmap_fragment>', surf ? 'float metalnessFactor = vSurf.y;' : '#include <metalnessmap_fragment>')
      .replace('#include <opaque_fragment>', `${glow}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => tint + glow + kit + surf; return m;
}

// What stands in those rooms: boxes and eggs met by the same line of sight, so a flat has depth and parallax from anywhere and costs no triangles. Which room it is follows the floor:
// studios to 13, then one, two and three bedrooms, whose windows are a living room, a bedroom or a dining room in turn. Metres: x along the front, y up, z in
const ROOMS = `
    vec3 gO, gD, gC, gN; float gT, gE;
    void bx(vec3 a, vec3 b, vec3 c) { vec3 i = 1. / gD, p = (a - gO) * i, q = (b - gO) * i, l = min(p, q), h = max(p, q); float n = max(l.x, max(l.y, l.z)), f = min(h.x, min(h.y, h.z)); if (n < f && n > 0. && n < gT) { gT = n; gC = c; gE = 0.; gN = -sign(gD) * step(l.yzx, l) * step(l.zxy, l); } }
    void egg(vec3 o, vec3 r, vec3 c, float e) { vec3 p = (gO - o) / r, v = gD / r; float a = dot(v, v), b = dot(p, v), k = b * b - a * (dot(p, p) - 1.); if (k > 0.) { float n = (-b - sqrt(k)) / a; if (e < 0.) { vec3 l = floor((p + v * n) * r * 13.); float h = h1(l); if (h < .42) return; c *= .55 + h; e = 0.; } if (n > 0. && n < gT) { gT = n; gC = c; gE = e; gN = normalize((p + v * n) / r); } } }
    float under(vec2 p, vec4 r) { vec2 k = max(max(r.xy - p, p - r.zw), 0.); return 1. - .5 * exp(-5. * length(k)); }
    vec3 cloth(float k) { return k < .17 ? vec3(.62, .58, .5) : k < .34 ? vec3(.07, .13, .2) : k < .5 ? vec3(.12, .2, .15) : k < .66 ? vec3(.42, .13, .08) : k < .83 ? vec3(.3, .29, .28) : vec3(.5, .3, .1); }
    void sofa(float z, float w, vec3 c, vec3 k) { bx(vec3(.06, .12, z), vec3(1., .44, z + w), c); bx(vec3(.06, .12, z), vec3(.32, .84, z + w), c * .92); bx(vec3(.06, .1, z - .16), vec3(1., .62, z), c); bx(vec3(.06, .1, z + w), vec3(1., .62, z + w + .16), c); egg(vec3(.45, .62, z + .32), vec3(.13, .22, .25), k, 0.); egg(vec3(.45, .62, z + w - .32), vec3(.13, .22, .25), mix(k, vec3(.7), .6), 0.); }
    void bed(float z, vec3 c, vec3 wood) { bx(vec3(.04, .08, z - .1), vec3(.13, 1.15, z + 1.75), mix(c, wood, .4)); bx(vec3(.13, .12, z), vec3(2.12, .32, z + 1.65), wood); bx(vec3(.13, .32, z), vec3(2.12, .56, z + 1.65), vec3(.74, .73, .7)); bx(vec3(1.35, .3, z - .02), vec3(1.95, .585, z + 1.67), c); egg(vec3(.42, .64, z + .42), vec3(.2, .14, .34), vec3(.8), 0.); egg(vec3(.42, .64, z + 1.22), vec3(.2, .14, .34), vec3(.8), 0.);
      bx(vec3(.05, .1, z - .62), vec3(.45, .5, z - .16), wood); egg(vec3(.25, .78, z - .38), vec3(.14, .13, .14), vec3(.8, .7, .55), 1.); bx(vec3(.235, .5, z - .395), vec3(.265, .7, z - .365), vec3(.1)); }
    void kitchen(float x, vec3 c, vec3 wood) { bx(vec3(x, .1, 4.78), vec3(4.44, .9, 5.4), c); bx(vec3(x - .02, .9, 4.74), vec3(4.44, .95, 5.4), vec3(.72, .71, .68)); bx(vec3(x, 1.5, 5.05), vec3(4.44, 2.25, 5.4), mix(c, vec3(.66), .6)); bx(vec3(x - .64, .08, 4.76), vec3(x, 2.25, 5.4), wood); bx(vec3(x - .58, .95, 4.75), vec3(x - .06, 1.5, 4.77), vec3(.03)); bx(vec3(x + .5, 1.47, 5.08), vec3(4.3, 1.5, 5.12), vec3(1.)); if (gT < 1e5 && gC == vec3(1.)) gE = .8; }
    void chair(vec2 p, float s, vec3 c) { bx(vec3(p.x - .22, .42, p.y - .22), vec3(p.x + .22, .48, p.y + .22), c); bx(vec3(p.x - .22, .48, p.y + s * .2 - .025), vec3(p.x + .22, .9, p.y + s * .2 + .025), c); bx(vec3(p.x - .19, .06, p.y - .19), vec3(p.x - .15, .42, p.y + .19), c * .4); bx(vec3(p.x + .15, .06, p.y - .19), vec3(p.x + .19, .42, p.y + .19), c * .4); }
    void dining(vec2 p, vec3 wood, vec3 c) { bx(vec3(p.x - .7, .71, p.y - .4), vec3(p.x + .7, .76, p.y + .4), wood); bx(vec3(p.x - .5, .06, p.y - .08), vec3(p.x + .5, .71, p.y + .08), wood * .5); chair(p + vec2(-.35, -.58), -1., c); chair(p + vec2(.35, -.58), -1., c); chair(p + vec2(0., .6), 1., c); egg(vec3(p.x, 1.86, p.y), vec3(.24, .13, .24), vec3(.85, .75, .6), 1.); bx(vec3(p.x - .01, 1.95, p.y - .01), vec3(p.x + .01, 2.8, p.y + .01), vec3(.05)); }
    void stand(vec2 p) { egg(vec3(p.x, 1.55, p.y), vec3(.2, .17, .2), vec3(.85, .75, .6), 1.); bx(vec3(p.x - .015, .08, p.y - .015), vec3(p.x + .015, 1.45, p.y + .015), vec3(.06)); }
    void plant(vec2 p, float k) { bx(vec3(p.x - .16, .06, p.y - .16), vec3(p.x + .16, .4, p.y + .16), mix(vec3(.55, .28, .17), vec3(.6), step(.5, k))); vec3 g = vec3(.09, .17, .06); egg(vec3(p.x, .85, p.y), vec3(.3, .42, .28), g, -1.); egg(vec3(p.x + .16, 1.15, p.y + .05), vec3(.26, .3, .24), g * 1.5, -1.); egg(vec3(p.x - .17, 1.05, p.y - .04), vec3(.24, .32, .24), g * 1.25, -1.); bx(vec3(p.x - .015, .4, p.y - .015), vec3(p.x + .015, 1.1, p.y + .015), vec3(.1, .07, .04)); }
    void furnish(vec3 o, vec3 d, float t, inout vec3 q, inout vec3 base, float r1, float r2, float r3, float r4, float room, float storey, float wide, float hi) {
      gO = o; gD = d + vec3(1e-5) * (step(0., d) * 2. - 1.); gT = t; gC = vec3(-1.); gN = vec3(0.); gE = 0.;
      vec3 a = cloth(r2), b = cloth(fract(r2 * 7. + .37)), wood = mix(vec3(.13, .07, .04), vec3(.42, .27, .15), step(.45, r4) * (.6 + .4 * r1)), front = r3 < .35 ? wood : r3 < .7 ? vec3(.62, .61, .57) : vec3(.1, .15, .14); float turn = mod(room + storey, storey < 27.5 ? 2. : 3.), what = storey < 14.5 ? 3. : turn < .5 ? 0. : turn < 1.5 ? 1. : 2., shade = 1.; vec2 f = q.xz; bool floor_ = q.y < .1, side = q.x < .02, far = q.z > 5.38; vec4 rug = vec4(0.);
      if (what < .5) { sofa(1.15, 1.9, a, b); bx(vec3(1.5, .34, 1.6), vec3(2.15, .4, 2.6), wood); bx(vec3(1.62, .06, 1.75), vec3(2.03, .34, 2.45), wood * .45); bx(vec3(4.05, .1, 1.1), vec3(4.45, .52, 2.9), wood); bx(vec3(4.4, .82, 1.35), vec3(4.46, 1.55, 2.65), vec3(.012)); kitchen(1.75, front, wood); dining(vec2(3., 3.7), wood, b); stand(vec2(.42, .62)); if (r4 > .35) plant(vec2(3.95, .5), r1); shade = under(f, vec4(.06, 1., 1., 3.2)) * under(f, vec4(1.6, 1.7, 2.05, 2.5)) * under(f, vec4(2.3, 3.3, 3.7, 4.1)); rug = vec4(.75, 1., 2.9, 3.2); }
      else if (what < 1.5) { bed(1.35, a, wood); bx(vec3(1.3, .08, 4.78), vec3(4.44, 2.35, 5.4), front); bx(vec3(3.95, .7, 1.2), vec3(4.45, .75, 2.5), wood); bx(vec3(4., .06, 1.25), vec3(4.4, .7, 1.75), wood * .8); chair(vec2(3.6, 2.1), 1., b); egg(vec3(4.2, 1.05, 1.45), vec3(.12, .11, .12), vec3(.8, .7, .55), 1.); if (r4 > .5) plant(vec2(3.9, .5), r1); shade = under(f, vec4(.1, 1.3, 2.1, 3.)) * under(f, vec4(4., 1.2, 4.5, 2.5)); rug = vec4(.6, 1., 2.9, 3.4); }
      else if (what < 2.5) { dining(vec2(2.2, 1.9), wood, a); chair(vec2(1.2, 1.9), 1., a); bx(vec3(.05, .1, 1.), vec3(.48, .85, 3.), wood); egg(vec3(.26, 1.08, 1.4), vec3(.13, .15, .13), vec3(.8, .7, .55), 1.); egg(vec3(.26, 1., 2.5), vec3(.1, .16, .1), b, 0.); kitchen(1.75, front, wood); if (r4 > .3) plant(vec2(3.95, .55), r1); shade = under(f, vec4(1.5, 1.4, 2.9, 2.4)) * under(f, vec4(.05, 1., .5, 3.)); rug = vec4(1., .9, 3.4, 2.9); }
      else { bed(1.2, a, wood); gO.x = wide - gO.x; gD.x = -gD.x; gN.x = -gN.x; sofa(1.1, 1.5, b, a); gO.x = wide - gO.x; gD.x = -gD.x; gN.x = -gN.x; bx(vec3(2.55, .34, 1.3), vec3(3.1, .4, 2.1), wood); bx(vec3(2.65, .06, 1.4), vec3(3., .34, 2.), wood * .45); kitchen(2.2, front, wood); bx(vec3(.05, .08, 4.78), vec3(1.5, 2.35, 5.4), vec3(.62, .61, .58)); chair(vec2(3., 3.7), 1., wood); bx(vec3(2.6, .7, 3.1), vec3(3.5, .74, 3.55), wood); bx(vec3(3., .06, 3.25), vec3(3.08, .7, 3.4), wood * .4); egg(vec3(3.05, 1.86, 3.35), vec3(.2, .12, .2), vec3(.85, .75, .6), 1.); if (r4 > .4) plant(vec2(2.35, .5), r1); shade = under(f, vec4(.1, 1.2, 2.1, 2.9)) * under(f, vec4(3.5, 1., 4.45, 2.7)); rug = vec4(2.2, .9, 3.8, 2.6); }
      if (gC.x < 0.) { // the shell: boards, a rug, a skirting, a picture or two and the light that a lamp throws on the wall
        if (floor_) { float lane = floor(q.x / .19); base *= .86 + .24 * h1(vec3(lane, floor(q.z / 1.5 + h1(vec3(lane, 1., 2.))), 4.)); vec2 e = step(rug.xy, f) * step(f, rug.zw), k = step(rug.xy + .09, f) * step(f, rug.zw - .09); base = mix(base, mix(b, vec3(.6, .57, .5), .72) * (.8 + .2 * k.x * k.y), e.x * e.y); base *= shade; }
        else if (q.y < hi - .02) { base = mix(base, vec3(.72), step(q.y, .16)); vec2 w = far ? vec2(q.x - .5, q.y - 1.55) : vec2(q.z - 2.1, q.y - 1.65), s = far ? vec2(.3, .42) : vec2(.52, .34); float n = far ? step(q.x, 1.1) : side ? 1. : step(.5, what); vec2 k = step(abs(w), s), m = step(abs(w), s - .035), i = step(abs(w), s - .12); base = mix(base, wood * .6, n * k.x * k.y); base = mix(base, vec3(.74, .72, .66), n * m.x * m.y); base = mix(base, w.y > w.x * (r1 - .5) * 2. + (r4 - .5) * .3 ? b * 1.3 : a, n * i.x * i.y * .85); }
        vec3 g = min(vec3(q.x, q.y, q.z + .4), vec3(wide - q.x, hi - q.y, 5.4 - q.z)); float edge = g.x + g.y + g.z - min(g.x, min(g.y, g.z)) - max(g.x, max(g.y, g.z)); base *= mix(.62, 1., smoothstep(0., .6, edge));
      } else { q = o + gD * gT; base = gC * (abs(gN.y) > .5 ? 1.12 : abs(gN.z) > .5 ? .86 : .7) * (gE > 0. ? 1. : dot(gN, gN) < .5 ? 1. : .8 + .2 * gN.y) * mix(.6, 1., smoothstep(.05, .5, q.y)); if (what > .5 && what < 1.5 && q.z > 4.7 && q.y < 2.35) base *= 1. - .5 * step(abs(fract((q.x - 1.3) / .62) - .5), .012); if (q.z > 4.7 && q.y < .9 && abs(what - 1.) > .5) base *= 1. - .45 * step(abs(fract(q.x / .6) - .5), .012); }
    }`;

// The ground floor is one room under both blades, met by the same line of sight but in the tower's own metres (x east, z south): lifts in the stone core, the desk in the middle behind the doors,
// a lounge in the east wing with a hanging light over it and a quieter one in the west
const LOBBY = `
    void couch(vec3 p, vec2 s, vec3 c) { bx(p + vec3(-s.x, .1, -.45), p + vec3(s.x, .44, .45), c); vec3 b = vec3(s.x, 0., .45) * s.y; bx(p + vec3(-s.x, .1, min(b.z, b.z - .22 * s.y)), p + vec3(s.x, .82, max(b.z, b.z - .22 * s.y)), c * .9); bx(p + vec3(-s.x - .16, .1, -.45), p + vec3(-s.x, .62, .45), c); bx(p + vec3(s.x, .1, -.45), p + vec3(s.x + .16, .62, .45), c); }
    void palm(vec3 p, float h) { bx(p + vec3(-.42, 0., -.42), p + vec3(.42, .62, .42), vec3(.3, .22, .15)); bx(p + vec3(-.04, .6, -.04), p + vec3(.04, h * .7, .04), vec3(.12, .08, .05)); vec3 g = vec3(.05, .105, .03); egg(p + vec3(0., h * .8, 0.), vec3(.95, h * .24, .95), g, -1.); egg(p + vec3(.4, h * .62, .2), vec3(.6, h * .16, .6), g * 1.3, -1.); egg(p + vec3(-.35, h * .95, -.1), vec3(.55, h * .14, .55), g * 1.5, -1.); }
    void drops(vec3 p) { for (int i = 0; i < 7; i++) { float a = float(i) * 2.4, r = .25 + .16 * float(i); vec3 o = p + vec3(cos(a) * r, -.34 * float(i), sin(a) * r); egg(o, vec3(.24), vec3(.9, .78, .6), 1.); bx(vec3(o.x - .012, o.y, o.z - .012), vec3(o.x + .012, 5.9, o.z + .012), vec3(.2, .13, .07)); } }
    vec3 lobby(vec3 o, vec3 d, out float len) {
      gO = o; gD = d + vec3(1e-5) * (step(0., d) * 2. - 1.); gC = vec3(-1.); gN = vec3(0.); gE = 0.; const vec3 stone = vec3(.6, .53, .43), oak = vec3(.36, .19, .09), bronze = vec3(.33, .2, .1);
      vec3 far = (mix(vec3(-15., .06, -12.), vec3(15., 5.9, 12.), step(0., gD)) - o) / gD; gT = min(far.x, min(far.y, far.z)); float shell = gT;
      bx(vec3(-9.3, 0., -4.), vec3(6.3, 6., 1.), stone); if (gT < shell && gN.z > .5) { vec3 w = o + gD * gT; float k = step(abs(w.x), 3.1); // the face of the core: a wall of oak ribs behind the desk, courses of stone and the lifts beside it
          gC = mix(stone * (.86 + .2 * h1(vec3(floor(w.x / 1.2 + .5 * mod(floor(w.y / .7), 2.)), floor(w.y / .7), 1.))), oak * (.55 + .6 * step(.35, fract(w.x / .16))), k); float cx = w.x < 0. ? abs(abs(w.x + 6.1) - .95) : abs(w.x - 4.75), in_ = step(cx, .62) * step(w.y, 2.5), rim = step(cx, .74) * step(w.y, 2.62) - in_; gC = mix(gC, bronze * (.95 + .25 * step(.0, sin(w.y * 2.))) * step(.012, cx), in_ * (1. - k)); gC = mix(gC, vec3(1., .85, .6), rim * (1. - k)); gE = rim * (1. - k) * .9 + k * .22 * smoothstep(2.5, 5.9, w.y); }
      bx(vec3(-2.3, 0., 2.5), vec3(2.3, 1.02, 3.25), vec3(.68, .64, .57)); if (gC == vec3(.68, .64, .57) && gN.z > .5) { vec3 w = o + gD * gT; gC *= .82 + .3 * h1(vec3(floor(w.x * 3. + w.y * 4.), 1., 2.)) * step(.1, w.y); gE = .7 * (1. - step(.1, w.y)); } bx(vec3(-2.45, 1.02, 2.35), vec3(2.45, 1.1, 3.4), oak * 1.3); bx(vec3(-1.35, 1.1, 2.6), vec3(-.75, 1.5, 2.65), vec3(.03)); egg(vec3(1.5, 1.42, 2.85), vec3(.2, .16, .2), vec3(.9, .78, .6), 1.); bx(vec3(1.48, 1.1, 2.83), vec3(1.52, 1.35, 2.87), bronze);
      if (o.x > 0. || d.x > 0.) { couch(vec3(9., .06, 9.3), vec2(1.15, 1.), vec3(.12, .2, .17)); couch(vec3(9., .06, 6.), vec2(1.15, -1.), vec3(.45, .24, .1)); bx(vec3(11.5, .16, 7.), vec3(12.3, .46, 8.1), vec3(.6, .56, .48)); bx(vec3(12.1, .46, 7.), vec3(12.3, .9, 8.1), vec3(.6, .56, .48)); egg(vec3(9., .36, 7.65), vec3(.75, .07, .55), vec3(.6, .55, .48), 0.); bx(vec3(8.7, .06, 7.5), vec3(9.3, .34, 7.8), bronze); palm(vec3(12.7, .06, 4.2), 4.2); palm(vec3(5., .06, 9.6), 3.4); drops(vec3(9., 4.9, 7.6)); bx(vec3(8., .06, .4), vec3(13., 2.7, .9), oak); }
      if (o.x < 0. || d.x < 0.) { couch(vec3(-6.4, .06, 3.9), vec2(1.4, 1.), vec3(.42, .38, .31)); couch(vec3(-11.8, .06, 2.4), vec2(1.1, -1.), vec3(.12, .2, .17)); egg(vec3(-11.8, .34, 3.7), vec3(.55, .06, .45), vec3(.6, .55, .48), 0.); bx(vec3(-12., .06, 3.6), vec3(-11.6, .32, 3.8), bronze); palm(vec3(-13., .06, 0.), 4.); palm(vec3(-4., .06, 4.), 3.); drops(vec3(-11.6, 4.8, 2.8)); }
      len = gT; vec3 q = o + gD * gT; if (gC.x >= 0.) return gC * (gE > 0. ? 1. : abs(gN.y) > .5 ? 1.15 : abs(gN.z) > .5 ? 1. : dot(gN, gN) < .5 ? 1. : .78) * mix(.6, 1., smoothstep(.06, .7, q.y));
      if (far.y <= min(far.x, far.z)) { if (gD.y > 0.) { vec2 g = abs(fract(q.xz / 1.8) - .5); gE = step(length(g), .06) * 1.3; return oak * (.8 + .35 * step(.08, fract(q.x / .3))) * 1.25 + gE; } vec2 k = step(vec2(.012), fract(q.xz / 1.2)); float rug = step(abs(q.x - 9.), 2.6) * step(abs(q.z - 7.6), 2.3); return mix(vec3(.52, .48, .42) * (.9 + .16 * h1(vec3(floor(q.xz / 1.2), 5.))) * (.75 + .25 * k.x * k.y), vec3(.38, .22, .13), rug) * under(q.xz, vec4(7.8, 5.5, 10.2, 9.8)) * under(q.xz, vec4(-2.4, 2.4, 2.4, 3.3)) * under(q.xz, vec4(-9.3, -4., 6.3, 1.)); }
      return mix(vec3(.1, .14, .16), vec3(.05, .07, .11), uNight) + step(abs(fract(q.x / 1.5 + q.z / 1.5) - .5), .03) * .04; // and out through the glass on the other side
    }`;

// the curtain wall. Behind every pane is a real little room, worked out per pixel, and in front of it the sky and the city from halfway up the tower
const glassOf = (U, extra) => new THREE.ShaderMaterial({
  uniforms: { ...U, ...extra },
  vertexShader: `${V_HEAD} attribute vec3 aTan; attribute vec4 aCell; attribute vec2 aUv; varying vec3 vW, vN, vT; varying vec4 vCell; varying vec3 vUv, vD;
    void main() { vec3 transformed = position; ${V_MOVE} vec4 w = modelMatrix * vec4(transformed, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vT = mat3(modelMatrix) * vec3(aTan.x, 0., aTan.y); vD = transpose(mat3(modelMatrix)) * (w.xyz - cameraPosition); vCell = aCell; vUv = vec3(aUv.x * aTan.z, aUv.y, aTan.z); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${G_SKY} uniform float uP; uniform samplerCube uCubeDay, uCubeDusk; uniform float uLit, uHalo, uFine; uniform vec4 uHome; uniform sampler2D uRoom, uFrame; uniform vec3 uWalls, uBay; uniform float uShown; varying vec3 vW, vN, vT, vAt; varying vec4 vCell; varying vec3 vUv, vD;
${ROOMS}
${LOBBY}
    void main() {
      if (vAt.y > uWipe) discard;
      vec3 V = normalize(vW - cameraPosition), N = normalize(vN), T = normalize(vT); float kind = vCell.z, id = vCell.w * 71. + kind * 13., storey = floor(vCell.y + .5), H = kind > .5 && kind < 1.5 ? 6.3 : 3.3;
      // the room: rx along the front, ry up, z in
      float wide = kind > 1.5 && kind < 2.5 ? vUv.z : 4.5, s = kind > 1.5 && kind < 2.5 ? vUv.x : (floor(vCell.x + .5) * 1.5 + vUv.x / vUv.z * 1.5), room = floor(s / wide), rx = s - room * wide, lo = .06, hi = H - .5, deep = kind > .5 && kind < 1.5 ? 8. : 5.4;
      vec3 d = vec3(dot(V, T), V.y, max(.02, -dot(V, N))); float ry = clamp(vUv.y, lo, hi), fine = fwidth(vUv.y); vec3 dx = dFdx(d), dy = dFdy(d); vec2 sx = vec2(dFdx(vUv.x), dFdy(vUv.x)), sy = vec2(dFdx(vUv.y), dFdy(vUv.y)); if (h1(vec3(room + id, storey, 37.)) > .5) { rx = wide - rx; d.x = -d.x; dx.x = -dx.x; dy.x = -dy.x; sx = -sx; } // half the rooms are the other way round
      float tx = (d.x > 0. ? wide - rx : rx) / max(abs(d.x), 1e-4), ty = (d.y > 0. ? hi - ry : ry - lo) / max(abs(d.y), 1e-4), tz = deep / d.z, t = min(tx, min(ty, tz)); vec3 q = vec3(rx, ry, 0.) + d * t;
      float r1 = h1(vec3(room + id, storey, 3.)), r2 = h1(vec3(room + id, storey, 17.)), r3 = h1(vec3(room + id, storey, 29.));
      vec3 wall = mix(vec3(.62, .6, .56), mix(vec3(.38, .43, .43), vec3(.56, .45, .35), r2), step(.72, r3)), boards = mix(vec3(.42, .31, .21), vec3(.5, .47, .43), step(.6, r2)), base = t == ty ? (d.y > 0. ? vec3(.8) : boards) : wall;
      float own = uHome.w * step(uPick.x, vAt.y) * step(vAt.y, uPick.y) * step(abs(vCell.w - uHome.x), .1) * step(uHome.y - .1, vCell.x) * step(vCell.x, uHome.z + .1) * step(abs(kind - 1.5), 2.) * step(1., abs(kind - 1.5)); // the bay you fly to
      float seen = kind < .5 || kind > 2.5 ? 1. - smoothstep(.13, .2, fine) : 0.; gE = 0.; if (seen > 0.) { // edges in here are the shader's own, so it smooths them itself: four lines of sight to a pixel at rest, fewer on the move
        vec3 sum = vec3(0.), qs = vec3(0.); float es = 0., r4 = h1(vec3(room + id, storey, 41.)); int many = int(uFine);
        for (int i = 0; i < many; i++) { vec2 o = many < 2 ? vec2(0.) : many < 3 ? vec2(.25, .25) * (i == 0 ? 1. : -1.) : (i < 2 ? vec2(.125, .375) : vec2(.375, -.125)) * ((i & 1) == 0 ? 1. : -1.); vec3 di = d + dx * o.x + dy * o.y; vec3 p = vec3(clamp(rx + sx.x * o.x + sx.y * o.y, 0., wide), clamp(ry + sy.x * o.x + sy.y * o.y, lo, hi), 0.);
          float ax = (di.x > 0. ? wide - p.x : p.x) / max(abs(di.x), 1e-4), ay = (di.y > 0. ? hi - p.y : p.y - lo) / max(abs(di.y), 1e-4), ti = min(ax, min(ay, deep / di.z)); vec3 qi = p + di * ti, bi = ti == ay ? (di.y > 0. ? vec3(.8) : boards) : wall; furnish(p, di, ti, qi, bi, r1, r2, r3, r4, room, storey, wide, hi); sum += bi; qs += qi; es += gE; }
        base = mix(base, sum / uFine, seen); q = mix(q, qs / uFine, seen); gE = es / uFine * seen; }
      float hall = step(.5, kind) * step(kind, 1.5), run = 0.; if (hall > .5) { vec3 e = normalize(vD), ex = dFdx(e), ey = dFdy(e), px = dFdx(vAt), py = dFdy(vAt), sum = vec3(0.); float es = 0., l; int many = int(uFine); for (int i = 0; i < many; i++) { vec2 o = many < 2 ? vec2(0.) : many < 3 ? vec2(.25, .25) * (i == 0 ? 1. : -1.) : (i < 2 ? vec2(.125, .375) : vec2(.375, -.125)) * ((i & 1) == 0 ? 1. : -1.); sum += lobby(vAt + px * o.x + py * o.y, normalize(e + ex * o.x + ey * o.y), l); es += gE; run += l; } base = sum / uFine; gE = es / uFine; run /= uFine; }
      // a storey just closed is still bare: concrete, metal studs, a duct. Then it gets its boards, and further down the finished flats have their lamps on already
      float site = (1. - smoothstep(5.3, 5.6, uP)) * step(kind, .5), age = uP - 3.62 - (storey - 3.) * .042 + r2 * .14, done = 1.; if (site > 0.) { bool walls = t != ty; float along = abs(d.x) * t > .0 && t < deep / d.z - .001 ? q.z : q.x, j6 = abs(fract(along / .6) - .5) * .6, j12 = abs(fract(along / 1.2) - .5) * 1.2, sm = 1. - smoothstep(.1, .3, fine);
        vec3 bare = walls ? mix(vec3(.15, .145, .14), vec3(.5, .53, .55), (1. - smoothstep(.03, .05, .3 - j6)) * sm + .18 * (1. - sm)) : d.y > 0. ? mix(mix(vec3(.3, .295, .28), vec3(.62, .66, .68), step(abs(q.z - 1.5), .28)), vec3(.5, .14, .09), step(abs(q.z - 2.3), .06)) : vec3(.3, .29, .275) * (.8 + .4 * n2(q.xz * 2.)), board = walls ? vec3(.6, .57, .51) * (1. - .3 * (1. - smoothstep(.01, .03, .6 - j12)) * sm) : d.y > 0. ? vec3(.62, .6, .56) : vec3(.33, .31, .29);
        done = smoothstep(.62, .66, age); vec3 now = mix(mix(bare, board, smoothstep(.3, .34, age)), base, done); base = mix(base, now, site); gE *= mix(1., done, site); done = mix(1., done, site); }
      float away = mix(q.z / deep, min(1., run / 22.), hall); vec3 inside = base * mix(.62, .1, pow(away, .6)) * mix(vec3(.9, .98, 1.02), vec3(.1, .13, .19), uNight);
      // curtains, drawn a little on some, right across on a few. In the evening more of them are pulled half way
      float drawn = kind < .5 ? (r1 > .93 ? 1. : r1 > .6 ? .1 + .16 * r2 + uNight * step(.74, r1) * (.2 + .22 * r2) : .075) : 0., edge = r1 > .6 ? (r3 > .5 ? rx / wide : 1. - rx / wide) : min(rx, wide - rx) / wide, fall = kind < .5 && r2 > .58 ? .35 + 1.9 * fract(r3 * 7.3) * fract(r2 * 5.1) : 0., cloth = max(step(edge, drawn), .94 * step(H - .62 - fall, ry) * step(.01, fall)) * (1. - own) * done; /* a blind let down part of the way */ vec3 linen = vec3(.66, .65, .62) * (.82 + .18 * sin(s * 21.) * step(edge, drawn)) * mix(1., .8, fract(r1 * 9.7)); inside = mix(inside, linen * mix(vec3(.6), vec3(.05, .06, .08), uNight), cloth * .86);
      // the lamps go on by the flat, not by the window. Most flats have two bays, some have one, and the walls between them stand above each other. On some floors hardly anybody is home.
      // In a flat with its lamps on, one room may have a single lamp, or only the light through the door; in a few dark ones a screen is on
      float two = floor(room * .5), flat_ = h1(vec3(two + id, 7., 3.)) < .34 ? room : two + 40., f1 = h1(vec3(flat_ + id, storey, 61.)), f2 = h1(vec3(flat_ + id, storey, 67.)), f3 = h1(vec3(flat_ + id, storey, 71.)), home = kind < .5 ? .16 + .72 * h1(vec3(id, storey, 73.)) : 1., screen = step(home, f1) * step(f1, home + .05) * step(r3, .5);
      float picked = uPick.z * step(uPick.x, vAt.y) * step(vAt.y, uPick.y), on = step(f2 * .2 + storey / 42. * .8, uLit * 1.02) * max(step(f1, home), screen); on = max(on, picked); screen *= 1. - picked;
      vec3 lamp = mix(vec3(1., .43, .12), vec3(1., .62, .3), f2) * (.34 + 1.5 * pow(f3, 1.6)) * (.8 + .4 * r2); lamp = mix(lamp, vec3(.96, .82, .62), step(.84, fract(f2 * 4.3)) * .7); lamp *= max(kind > .5 ? 1. : r3 < .58 ? 1.1 : r3 < .82 ? .5 : .13, picked * .9); lamp = mix(lamp, vec3(.13, .185, .29) * (.35 + .75 * f3), screen); // no two flats the same: one lamp, all of them, a kitchen's white light
      float pool = exp(-3.2 * length(vec2(q.x - wide * (.25 + .5 * r2), q.z - 2.4))) * 2.2 * float(t == ty && d.y > 0.); vec3 lit = base * lamp * (.5 + pool + .5 * (1. - away)); lit = mix(lit, linen * lamp * .7, cloth * .8); lit *= 1. + own * uHalo * 1.8; lit += gE * lamp * (1. - cloth) * 2.4;
      if (kind > .5 && kind < 1.5) { on = 1.; lit = base * mix(vec3(1., .84, .64), vec3(1.15, .76, .42), uNight) * (1.5 - .7 * away) + gE * vec3(1., .74, .44) * 2.2; } if (kind > 1.5 && kind < 2.5) { on = step(storey / 42., uLit); float up = (mod(storey, 2.) < .5 ? vUv.x : vUv.z - vUv.x) / vUv.z * 2.6 + .1; lit = vec3(1., .66, .37) * (.6 + .8 * smoothstep(.1, 2.7, vUv.y)) * mix(1., .55, smoothstep(.3 + fine, .26, abs(vUv.y - up)) * (1. - smoothstep(.035, .09, fine))); } /* the stair: a flight on every floor, first one way, then the other. From far off only the light is left */
      inside += lit * on * mix(hall > .5 ? 1.7 : kind > .5 && kind < 2.5 ? .16 : .0, hall > .5 ? .8 : kind > 1.5 && kind < 2.5 ? .42 : 2.9 + .4 * smoothstep(.1, .24, fine), max(uNight, picked * .8)); inside += base * site * mix(vec3(1., .74, .42) * .55, lamp * 1.1, done) * step(r3, .62) * (.45 + pool); inside *= mix(vec3(.32, .42, .46), vec3(1.), uNight); inside += lit * step(r3, .13) * step(kind, .5) * (1. - uNight) * (1. - on) * .33; /* a few lamps are left on by day */ inside *= mix(1., .3, min(1., uPick.z) * (1. - picked)); // every other floor steps back
      // spandrel, transoms and the joints between panels
      float fx = fwidth(vUv.x) + 1e-4, fy = fwidth(vUv.y) + 1e-4, sp = kind > .5 && kind < 1.5 ? 0. : smoothstep(H - .62 - fy, H - .62 + fy, vUv.y) + 1. - smoothstep(.1 - fy, .1 + fy, vUv.y);
      float side = min(vUv.x, vUv.z - vUv.x), joint = 1. - smoothstep(.028, .028 + fx * 1.2, side); joint = max(joint * min(1., .045 / fx + .25 * smoothstep(.34, .12, fx)), (1. - smoothstep(.035, .035 + fy * 1.2, min(vUv.y, abs(vUv.y - (H - .62))))) * min(1., .05 / fy + .3 * smoothstep(.34, .12, fy)));
      // each panel hangs a hair out of true, so the sky breaks up from pane to pane as it does on a real front
      vec2 j = vec2(h1(vec3(vCell.x + id, storey, 5.)), h1(vec3(vCell.x + id, storey, 11.))) - .5; vec3 n = normalize(N + T * (j.x * .02 + (vUv.x / vUv.z - .5) * .011) + vec3(0., j.y * .022 + (vUv.y / H - .5) * .024, 0.)), R = reflect(V, n); R.y += .16 * (1. - abs(R.y)); // and it bellies a little, as much to the metre up as across: otherwise a cloud is pulled up into flames
      R = normalize(mix(R, (vW - vec3(0., 72., 0.)) / 300. + R, 1. - uNight * .6)); // the town and the clouds stand at a distance, not at infinity: their picture slides over the front as you move
      if (uNight < 1.) { float low = mix(.07, .46, smoothstep(0., 135., vAt.y)) - (V.y + (vAt.y - 72.) / 300.); R = normalize(R + vec3(0., (1. - uNight) * .5 * (low + sqrt(low * low + .004)), 0.)); } // by day a pane low down would mirror the street and turn the whole foot grey: it is tipped back just enough to keep the clouds, lower ones nearer the ground
      float soft = .9 + 1.3 * h1(vec3(vCell.x + id, storey, 23.)); vec3 env = vec3(0.); if (uNight < 1.) env = textureCube(uCubeDay, vec3(-R.x, R.yz), soft).rgb * (1. - uNight); if (uNight > 0.) env += textureCube(uCubeDusk, vec3(-R.x, R.yz), soft).rgb * uNight; /* some panes a little less clear, none quite the same tint */ env *= vec3(1.) + (vec3(j.x, j.y, r1 - .5)) * .09; env = mix(pow(env * 1.78, vec3(1.25)) * vec3(.87, 1.06, 1.05), env, max(uNight, uPaper)); env /= 1. + .8 * max(0., max(env.r, max(env.g, env.b)) - 1.1); /* the low sun is a bright sky in the glass, not a white sheet */ float c = max(0., -dot(V, n)), F = (mix(.56, .27, uNight) + .54 * pow(1. - c, mix(3.4, 5., uNight))) * (1. - .72 * own * (1. - uHalo)) * (1. - hall * mix(.72, .5, uNight)); // the street glass stands in the shade of the tower: you see in
      vec3 body = mix(inside * vec3(.8, .93, .9), mix(vec3(.034, .044, .05), vec3(.012, .016, .021), uNight), clamp(sp, 0., 1.)); vec3 col = body * (1. - F) + min(env, vec3(5.)) * F * vec3(.93, 1., 1.02);
      // what stands in front of a pane keeps the sky off it: the band above and below, and the fin at every third joint
      if (kind < .5) { float third = mod(floor(vCell.x + .5), 3.), fin = third < .5 ? vUv.x : third > 1.5 ? vUv.z - vUv.x : 9.; col *= (1. - .5 * exp(-max(0., H - .36 - vUv.y) * 3.2)) * (1. - .3 * exp(-max(0., vUv.y - .04) * 5.)) * (1. - .42 * exp(-fin * 4.5)); }
      if (kind < .5 && uNight < 1. && uPaper < 1.) { vec2 vh = normalize(V.xz), sh = vec2(${sin(AZ_DAY).toFixed(3)}, ${cos(AZ_DAY).toFixed(3)}), hh = normalize(sh - vh); float up = 30. + 100. * clamp(dot(vh, vec2(-.75, -.66)), -.4, 1.), k = max(0., dot(normalize(n.xz), hh)), on = (1. - uNight) * (1. - uPaper); /* the sun runs up the rounded edge that faces half way to it, higher as you go round */ col += vec3(1., .9, .74) * on * (pow(k, 260.) * (.12 + 1.1 * exp(-pow((vAt.y - up) / 16., 2.))) + .06 * pow(k, 40.) * exp(-pow((vAt.y - up) / 60., 2.))) * (.55 + .9 * h1(vec3(vCell.x + id, storey, 51.))) * step(kind, .5); }
      if (kind > 1.5 && kind < 2.5) col *= mix(.5, .85, uNight); // it lies deep between the blades, which keep the sky off it
      col = mix(col, mix(vec3(.05, .052, .054), vec3(.022, .023, .026), uNight) + env * .1, joint * .8);
      { vec3 b = normalize(N + T * (vUv.x < vUv.z * .5 ? .8 : -.8)), S = vec3(${(sin(AZ_DAY) * .74).toFixed(3)}, .67, ${(cos(AZ_DAY) * .74).toFixed(3)}); col += joint * vec3(1., .94, .84) * (.07 * max(0., dot(b, S)) + .5 * pow(max(0., dot(reflect(V, b), S)), 20.)) * (1. - uNight) * (1. - uPaper); } // the caps over the joints have a bevel, and it catches the sun
      col += picked * sp * vec3(1., .72, .42) * .9; col += vec3(1., .6, .26) * uHalo * picked * 1.1; // nothing spills onto the floors next to it
      { float m = max(col.r, max(col.g, col.b)); col /= 1. + max(0., m - .72) * .85; } // nothing on the front is ever paper white
      gl_FragColor = vec4(col, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>
      // the real flat, laid on the walls of its own room and seen from here. At the end of the flight the camera is where the pictures were taken, so they are the first frame of walk.html, pixel for pixel
      if (own * uShown > 0. && vUv.y < ${BAY[1]}) {
        vec3 ax = vec3(cos(uBay.z), 0., -sin(uBay.z)), az = vec3(-sin(uBay.z), 0., -cos(uBay.z)), v = normalize(vW - cameraPosition), w = vW - vec3(uBay.x, 0., uBay.y); d = vec3(dot(v, ax), v.y, dot(v, az)); // measured on the flat front, not on the panel: the studio's bay runs on into the rounded corner
        vec3 o = vec3(dot(w, ax), vUv.y, 0.), e = vec3(0., ${ARRIVE.eye.toFixed(1)}, -${ARRIVE.away.toFixed(1)}); o -= vec3(d.xy, 0.) * dot(w, az) / d.z;
        t = min((uWalls.z) / d.z, min(d.x > 0. ? (uWalls.y - o.x) / max(d.x, 1e-4) : (uWalls.x - o.x) / min(d.x, -1e-4), d.y > 0. ? (${BAY[1]} - o.y) / max(d.y, 1e-4) : o.y / max(-d.y, 1e-4)));
        vec3 g = o + d * max(t, 0.) - e; vec2 a = (e + g * (${ARRIVE.away.toFixed(1)} / g.z)).xy, k = vec2(${BAY[0].toFixed(1)}, ${BAY[1]});
        vec4 fr = texture2D(uFrame, vec2(o.x / k.x + .5, o.y / k.y)); vec3 real = mix(texture2D(uRoom, clamp(vec2(a.x / k.x + .5, a.y / k.y), .001, .999)).rgb, fr.rgb, fr.a); gl_FragColor.rgb = mix(gl_FragColor.rgb, real, uShown * own);
      }\n }`,
});
const clearOf = (U, extra) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...extra },
  vertexShader: `${V_HEAD} attribute float aUp; varying vec3 vW, vN; varying float vUp; void main() { vec3 transformed = position; ${V_MOVE} vec4 w = modelMatrix * vec4(transformed, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vUp = aUp; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${G_SKY} uniform samplerCube uCubeDay, uCubeDusk; uniform float uLit; varying vec3 vW, vN, vAt; varying float vUp;
    void main() { if (vAt.y > uWipe) discard; vec3 V = normalize(vW - cameraPosition), N = normalize(vN); if (dot(V, N) > 0.) N = -N; vec3 R = reflect(V, N), env = mix(textureCube(uCubeDay, vec3(-R.x, R.yz)).rgb, textureCube(uCubeDusk, vec3(-R.x, R.yz)).rgb, uNight); float F = mix(.24, .1, uNight) + .76 * pow(1. - max(0., -dot(V, N)), 4.);
      float crown = step(138.7, vAt.y), glow = crown * smoothstep(.9, 1., uLit) * (.78 * exp(-vUp * 1.9) + .13); vec3 col = min(env, vec3(4.)) * F + vec3(1., .66, .36) * glow * 1.7; float a = clamp(F + .1 + glow * .7, 0., 1.);
      gl_FragColor = vec4(col / a, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });

// ---------------------------------------------------------------- the drawing: lines that stay the same width on the screen, and lettering
function inked(U, list, extra = {}) {
  const pos = [], other = [], side = [], wide = [], idx = []; let n = 0;
  for (const [a, b, w = 1] of list) { for (const [p, q, s] of [[a, b, 1], [a, b, -1], [b, a, -1], [b, a, 1]]) { pos.push(...p); other.push(...q); side.push(s); wide.push(w); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4; }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', pos, 3], ['other', other, 3], ['side', side, 1], ['wide', wide, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra, uniforms: { ...U, uFrom: { value: -999 }, uSize: { value: new THREE.Vector2(1, 1) }, uInk: { value: new THREE.Color('#0d3b3a') }, uShow: { value: 1 } },
    vertexShader: `attribute vec3 other; attribute float side, wide; uniform vec2 uSize; varying float vY, vA; void main() { vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.), b = projectionMatrix * modelViewMatrix * vec4(other, 1.); vec2 d = (b.xy / b.w - a.xy / a.w) * uSize; d = length(d) > 0. ? normalize(d) : vec2(1., 0.); float w = max(wide * uSize.y / 900., .9); vA = min(1., .3 + wide * .6); a.xy += vec2(-d.y, d.x) * side * w / uSize * a.w; gl_Position = a; vY = position.y; }`,
    fragmentShader: `uniform vec3 uInk; uniform float uFrom, uShow; varying float vY, vA; void main() { if (vY < uFrom) discard; gl_FragColor = vec4(uInk, vA * uShow);\n#include <colorspace_fragment>\n }` }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}
function drawing(U) {
  const L = [], M = [], g = new THREE.Group(), turn = new THREE.Group(), F = 15.5; // M, turn: the measures beside the tower. They turn with whoever goes round it, so they can always be read
  for (const b of BLADES) {
    const r = ring(b), n = r.length;
    for (let l = 3; l <= b.top + 1; l++) { const y = level(l), belt = l === b.belt || l === b.belt + 2; for (let i = 0; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; L.push([[p[0], y, p[1]], [q[0], y, q[1]], belt || l === 3 || l === b.top + 1 ? 1.3 : 0.42]); } }
    for (let i = 0; i < n; i += 3) L.push([[r[i][0], level(3), r[i][1]], [r[i][0], b === A ? crownAt(r[i][1]) : level(b.top + 1), r[i][1]], 0.42]);
    for (const [x, z] of [[b.x0, b.z0 + RAD], [b.x0, b.z1 - RAD], [b.x1, b.z0 + RAD], [b.x1, b.z1 - RAD], [b.x0 + RAD, b.z1], [b.x1 - RAD, b.z1]]) L.push([[x, 0, z], [x, b === A ? crownAt(z) : DECK, z], 1.2]);
    if (b === A) for (let i = 0; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; L.push([[p[0], crownAt(p[1]), p[1]], [q[0], crownAt(q[1]), q[1]], 1.8]); }
    for (let i = 0; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; L.push([[p[0], 0.1, p[1]], [q[0], 0.1, q[1]], 1.6]); }
  }
  const dim = (a, b, t) => { M.push([a, b, 1]); for (const p of [a, b]) M.push([p.map((x, i) => x - t[i]), p.map((x, i) => x + t[i]), 1.8]); }, hx = -27, hy = 27;
  dim([hx, 0, F], [hx, TIP, F], [1.2, 1.2, 0]); M.push([[hx - 3, TIP, F], [A.x0 + 6, TIP, A.z1], 0.5], [[hx - 3, 0, F], [A.x0, 0, F], 0.5]);
  dim([hy, 0, F], [hy, DECK, F], [1.2, 1.2, 0]); M.push([[hy + 3, DECK, F], [B.x1 - 4, DECK, B.z1], 0.5], [[hy + 3, 0, F], [B.x1, 0, F], 0.5]);
  for (let l = 1; l <= 43; l++) M.push([[hx + 1.6, level(l), F], [hx + (l % 5 === 0 ? 4.2 : 2.6), level(l), F], l % 5 ? 0.5 : 1]);
  const S = SITE, c = [[S.x0, S.z0], [S.x1, S.z0], [S.x1, S.z1], [S.x0, S.z1]]; c.forEach((p, i) => { const q = c[(i + 1) % 4], m = round(hypot(q[0] - p[0], q[1] - p[1]) / 3.2); for (let k = 0; k < m; k++) L.push([[mix(p[0], q[0], k / m), 0.1, mix(p[1], q[1], k / m)], [mix(p[0], q[0], (k + 0.6) / m), 0.1, mix(p[1], q[1], (k + 0.6) / m)], 1.6]); });
  const lines = inked(U, L), dims = inked(U, M); turn.add(dims); g.add(lines, turn);
  const word = (text, h, x, y, right) => { const e = document.createElement('canvas'), k = e.getContext('2d'), f = '600 100px "Big Shoulders"'; e.height = 116; k.font = f; e.width = Math.ceil(k.measureText(text).width) + 16; k.font = f; k.fillStyle = '#0d3b3a'; k.textBaseline = 'middle'; k.fillText(text, 8, 60); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const w = h * e.width / 116, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.position.set(x + (right ? -w / 2 : w / 2), y, F); m.renderOrder = 6; m.userData.x = m.position.x; turn.add(m); };
  word(`${TIP.toFixed(1)} m`, 7, hx - 2.5, TIP * 0.56, true); word(`${DECK.toFixed(1)} m`, 7, hy + 2.5, DECK * 0.56); word('Floor 42', 4.4, hx - 2.5, level(42) + 1, true); word('Garden', 4.4, hy + 2.5, DECK - 4);
  return { g, lines, dims, turn, words: turn.children.slice(1) };
}
function piles(U) { const L = [], P = PIT.y, D = -27; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const x = -17.5 + i * 5, z = -12.5 + j * 5; for (const s of [-0.75, 0.75]) L.push([[x + s, P, z], [x + s, D - (i * 7 + j * 3) % 4, z], j === 5 ? 1.5 : 0.7]); L.push([[x - 0.75, D - (i * 7 + j * 3) % 4, z], [x + 0.75, D - (i * 7 + j * 3) % 4, z], j === 5 ? 1.5 : 0.7]); } for (const z of [-15, 15]) L.push([[-30, -21, z], [30, -21, z], 0.8]); return inked(U, L, { depthTest: false }); }

// the ground cut open round the plot while the piles are shown: the faces of a block of earth that look at the camera, darkest at the top and gone by 33 m down.
// Drawn over the picture like the piles themselves, so the site stands on its own ground and does not float over them
function earth() {
  const M = 2.5, S = SITE, c = [[S.x1 + M, S.z1 + M], [S.x0 - M, S.z1 + M], [S.x0 - M, S.z0 - M], [S.x1 + M, S.z0 - M]], pos = [], col = [], idx = [], k = new THREE.Color();
  const beds = [[0, -0.9, '#4a433d', '#4a433d', 0.96, 0.96], [-0.9, PIT.y, '#75655a', '#7f6e60', 0.95, 0.95], [PIT.y, -13, '#8a7969', '#93846f', 0.94, 0.9], [-13, -22, '#978a79', '#a39887', 0.9, 0.55], [-22, -33, '#a39887', '#aeb3b2', 0.55, 0]];
  c.forEach((a, i) => { const b = c[(i + 1) % 4]; for (const [y0, y1, c0, c1, a0, a1] of beds) { const n = pos.length / 3; for (const [p, y, tone, al] of [[a, y0, c0, a0], [b, y0, c0, a0], [b, y1, c1, a1], [a, y1, c1, a1]]) { pos.push(p[0], y, p[1]); k.set(tone); col.push(k.r, k.g, k.b, al); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 4.5; m.visible = false; return m;
}

// ---------------------------------------------------------------- where the camera stands at every step: what it looks at, bearing from south and height in degrees, distance,
// and the box (x, y, z from and to, in the tower's own metres) that has to fit in the free part of the screen. The zoom always comes from that fit, never from a number
const BODY = [-17.5, 17.5, 0, TIP, -14, 14];
const VIEWS = {
  hero: [[0, 74, 0], 13, 1, 470, BODY], drawing: [[0, 74, 0], 26, 3, 480, [-55, 55, 0, TIP + 1, 15.5, 15.5]], ground: [[0, -2, 0], 14, 17, 150, [-31, 31, -22, 5, -36, 21]], core: [[0, 54, 0], 14, 7, 330, [-25, 30, 24, 90, -14, 10]],
  floors: [[0, 84, 0], -13, 9, 330, [-21, 26, 52, 114, -14, 14]], glass: [[0, 108, 0], 16, 3, 250, [-20, 22, 74, 140, -14, 14]], dusk: [[0, 72, 0], 40, 3, 520, BODY], pick: [[0, 74, 0], 28, 3, 470, BODY],
};
// upright windows have the words above and below the picture: there the whole building is shown, so it never runs under them
const UPRIGHT = { ...VIEWS, core: [[0, 48, 0], 8, 2, 330, [-33, 33, 0, 96, -30, 21]], floors: [[0, 88, 0], -11, 7, 400, [-33, 33, 0, 180, -30, 21]], glass: [[0, 84, 0], 14, -2, 250, [-17.5, 26, 0, 180, -14, 14]] };
const TALL = 0.585, MOST = 8.4e6, LEAST = 2.2e6;                                          // the tower's least share of the canvas height; the most pixels in a frame, and what a slow machine gets at least
const STEPS = ['hero', 'drawing', 'ground', 'core', 'floors', 'glass', 'dusk', 'pick'];

// lamps bleed a little into the evening. Taken from the finished picture, so it costs the day and the anti-aliasing nothing: what is bright, a quarter the size, and its own mip levels as the blur
class Bleed {
  constructor(r) {
    this.r = r; this.size = new THREE.Vector2(); this.cam = new THREE.Camera(); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const pass = (fragmentShader, uniforms, more) => { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...more, fragmentShader: 'varying vec2 u; ' + fragmentShader, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }' })); m.frustumCulled = false; s.add(m); return [s, uniforms]; };
    this.pick = pass('uniform sampler2D t; uniform vec2 px; void main() { vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec3 c = pow(texture2D(t, u + px * vec2(i & 1, i >> 1) * 2. - px).rgb, vec3(2.2)); s += c * smoothstep(.45, .8, c.r); } gl_FragColor = vec4(s * .25, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.lay = pass('uniform sampler2D t; uniform float k; uniform vec2 px; vec3 at(float l) { vec2 o = px * exp2(l) * .5; return (textureLod(t, u + o, l) + textureLod(t, u - o, l) + textureLod(t, u + vec2(o.x, -o.y), l) + textureLod(t, u + vec2(-o.x, o.y), l)).rgb * .25; } void main() { gl_FragColor = vec4((at(1.) * .35 + at(2.) * .35 + at(3.) * .3 + at(4.) * .25) * k, 1.); }', { t: { value: this.rt.texture }, k: { value: 0 }, px: { value: new THREE.Vector2() } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor }); // laid on like a second exposure, so it never burns out what is bright already
  }
  draw(k) {
    const { r, rt, size: s } = this; r.getDrawingBufferSize(s); if (this.w !== s.x || this.h !== s.y) { this.w = s.x; this.h = s.y; this.shot?.dispose(); this.shot = new THREE.FramebufferTexture(s.x, s.y); this.shot.minFilter = this.shot.magFilter = THREE.LinearFilter; rt.setSize(max(1, s.x >> 2), max(1, s.y >> 2)); }
    r.copyFramebufferToTexture(this.shot); this.pick[1].t.value = this.shot; this.pick[1].px.value.set(1 / s.x, 1 / s.y); this.lay[1].px.value.set(1 / rt.width, 1 / rt.height); this.lay[1].k.value = k;
    r.setRenderTarget(rt); r.render(this.pick[0], this.cam); r.setRenderTarget(null); r.autoClear = false; r.render(this.lay[0], this.cam); r.autoClear = true;
  }
  dispose() { this.shot?.dispose(); this.rt.dispose(); for (const [s] of [this.pick, this.lay]) { s.children[0].geometry.dispose(); s.children[0].material.dispose(); } }
}

export class Tower {
  constructor(canvas) {
    this.canvas = canvas; this.p = 0; this.box = null; this.seenNow = true; this.pick = { n: 0, k: 0 }; this.yaw = 0; this.tilt = 0; this.leap = null; this.alive = true; this.most = MOST; this.moves = new Map();
    const small = this.small = matchMedia('(pointer: coarse)').matches || innerWidth < 900;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.debug.checkShaderErrors = /[?&]debug/.test(location.search); /* asking stops the page until the card is through */ r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(17, 1, 20, 5000);
    const v = value => ({ value }); this.U = { uP: v(END), uWipe: v(999), uNight: v(0), uPaper: v(0), uHalo: v(0), uPick: v(new THREE.Vector3()), uDay: v(null), uDusk: v(null), uReal: v(0), uClouds: v(null), uGrain: v(null), uAside: v(new THREE.Vector2(24, 1)) }; this.L = { uFine: v(4), uRoom: v(null), uFrame: v(null), uWalls: v(new THREE.Vector3()), uBay: v(new THREE.Vector3()), uShown: v(0), uHome: v(new THREE.Vector4()), uLit: v(0), uCubeDay: v(null), uCubeDusk: v(null) };
    this.seen = new ResizeObserver(() => this.size()); this.sight = new IntersectionObserver(e => { this.seenNow = e.at(-1).isIntersecting; if (this.seenNow) this.ask(); }); this.sight.observe(canvas); this.ready = this.make();
  }
  async make() {
    const { scene, U, L, r, small } = this, here = f => new URL(f, import.meta.url).href, load = new THREE.TextureLoader();
    const tex = async f => { const t = await load.loadAsync(here(f)); t.wrapS = THREE.RepeatWrapping; return t; };
    const [city, day, dusk, high, eve, grain, ground] = await Promise.all([fetch(here('city/city.json')).then(x => { if (!x.ok) throw Error(`city.json: ${x.status}`); return x.json(); }), tex('tex/home/sky-day.webp'), tex('tex/home/sky-dusk.webp'), tex('tex/home/day.webp'), tex('tex/home/eve.webp'), tex('tex/home/grain.webp'), load.loadAsync(here('city/calm.webp')), document.fonts?.load('600 40px "Big Shoulders"')]);
    if (!this.alive) return; U.uDay.value = day; U.uDusk.value = dusk; ground.anisotropy = min(8, r.capabilities.getMaxAnisotropy()); ground.flipY = false;
    for (const t of [high, eve]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } grain.wrapT = THREE.RepeatWrapping; grain.anisotropy = ground.anisotropy; Object.assign(U, { uSky: { value: high }, uEve: { value: eve }, uGrain: { value: grain } });

    // the sky, the ground and the city. All three fade into the same air
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 v; void main() { v = position - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 v; ${G_SKY} void main() { vec3 d = normalize(v); gl_FragColor = vec4(d.y < 0. ? air(d) : sky(d), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb += (h1(gl_FragCoord.xyx) - .5) / 128.; }` })); dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);
    // the neighbours are shadows of a city: real outlines and heights, no fronts. Light and shade are worked out as usual and then read off one cool ramp, so no colour gets in.
    // Each step back is paler, and every foot stands in a little mist, so they lie behind each other like cut paper
    const SHADE = `{ float k = clamp(dot(outgoingLight, vec3(.3, .5, .2)) / mix(1.4, .075, uNight), 0., 1.); vec3 tone = mix(mix(vec3(.105, .16, .225), vec3(.4, .5, .6), k), mix(vec3(.02, .026, .044), vec3(.056, .07, .11), k), uNight); tone = mix(tone, vec3(.72, .765, .765) * (.72 + .3 * k), uPaper * .9);
      float d = distance(vWorld, cameraPosition), f = 1. - exp(-pow(d / 1550., 1.9)); f += (1. - f) * mix(.5, .3, uNight) * exp(-max(0., vWorld.y) / 30.) * smoothstep(500., 1300., d); SHADED outgoingLight *= 1. - uReal * mix(.18, .3, uNight); }`, shaded = (what = '') => SHADE.replace('SHADED', `outgoingLight = mix(${what || 'tone'}, air(normalize(vWorld - cameraPosition)) * mix(vec3(1.), vec3(.6, .78, 1.05), uNight * (1. - smoothstep(.45, 1., f))), f);`);
    const homes = cityOf(city.buildings); { const spot = []; for (const { h, pts } of city.buildings) { const [x, z] = [0, 1].map(i => (min(...pts.map(p => p[i])) + max(...pts.map(p => p[i]))) / 2), r = max(...pts.map(p => hypot(p[0] - x, p[1] - z))); for (let i = pts.length * 5; i--;) spot.push(x, z, r, h); } homes.setAttribute('aSpot', new THREE.Float32BufferAttribute(spot, 4)); } // five corners to every point of an outline: cityOf()
    const blocks = new THREE.Mesh(homes, patch(new THREE.MeshLambertMaterial({ color: '#e6e6e6' }), U, { kit: false, glow: shaded(), head: 'attribute vec4 aSpot; uniform vec2 uAside;', move: ASIDE })); blocks.castShadow = blocks.receiveShadow = true;
    const ct = cos(city.tower.rotY).toFixed(5), st = sin(city.tower.rotY).toFixed(5), pit = `abs(q.x) < ${PIT.x}. && abs(q.y) < ${PIT.z}.`;
    const land = patch(new THREE.MeshLambertMaterial({ map: ground, color: '#fff' }), U, { kit: false, tint: `float plot, g; { g = texture2D(map, clamp(vWorld.xz / 1800. + .5, .001, .999)).r; vec2 q = vec2(vWorld.x * ${ct} - vWorld.z * ${st}, vWorld.x * ${st} + vWorld.z * ${ct});
        float open = step(1.2, uP) * step(uP, 2.24); if (open > .5 && ${pit} && q.x < mix(-21., 21., clamp((uP - 1.2) / .16, 0., 1.))) discard;
        vec2 e = min(q - vec2(${SITE.x0}., ${SITE.z0}.), vec2(${SITE.x1}., ${SITE.z1}.) - q); plot = smoothstep(0., .4, min(e.x, e.y)) * (1. - uPaper); vec3 flag = vec3(.56, .51, .43) * (.68 + .64 * texture2D(uGrain, q / vec2(9.6, 9.6)).r), mud = vec3(.36, .31, .27) * (.86 + .28 * h1(floor(vec3(q * 1.3, 2.))));
        float lawn = step(length((q - vec2(-6., -30.)) / vec2(20., 8.)), 1.); flag = mix(flag, vec3(.2, .29, .13), lawn); diffuseColor.rgb = mix(vec3(1.06), mix(flag, mud, step(1.02, uP) * step(uP, 5.42)) * (.93 + .1 * n2(vWorld.xz * .09) + .04 * n2(vWorld.xz * 1.1)) * g, plot); // one plain tone with the streets as faint lines; only the tower's own plot is made of something
        ${BLADES.map(b => `{ vec2 a = max(abs(q - vec2(${(b.x0 + b.x1) / 2}., ${(b.z0 + b.z1) / 2}.)) - vec2(${(b.x1 - b.x0) / 2}., ${(b.z1 - b.z0) / 2}.), 0.); diffuseColor.rgb *= 1. - .42 * exp(-length(a) / 5.) * step(3.6, uP) * (1. - uPaper); }`).join(' ')} /* the sky the tower hides from the ground at its foot */ }`,
      glow: shaded('mix(tone * g, outgoingLight, plot)') });
    const plane = new THREE.PlaneGeometry(6000, 6000, 1, 1).rotateX(-PI / 2), floorMesh = new THREE.Mesh(plane, land); floorMesh.receiveShadow = true; this.town = new THREE.Group(); this.town.add(blocks, floorMesh); scene.add(this.town);

    // light: a sun with one large shadow map, the sky for fill, warm lamps in the lobby
    const sun = this.sun = new THREE.DirectionalLight('#fff0db', 3); sun.position.set(sin(AZ_DAY) * 620, 560, cos(AZ_DAY) * 620); sun.position.y = 470; sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 100, far: 1700 }); sun.shadow.mapSize.setScalar(small ? 2048 : 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.1; sun.shadow.radius = 2.2;
    this.hemi = new THREE.HemisphereLight('#d5e3ec', '#8b8f8c', 1.1); scene.add(sun, this.hemi);
    await new Promise(ok => setTimeout(ok)); if (!this.alive) return;

    // what the glass has to mirror: this sky and this city, seen from halfway up, once by day and once at dusk
    const shot = (night, size) => { const t = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(4, 4000, t); c.position.set(0, 72, 0); U.uNight.value = night; U.uReal.value = 1; this.light(night); c.update(r, scene); U.uReal.value = 0; return t; };
    r.shadowMap.needsUpdate = true; this.cubes = [shot(0, small ? 512 : 1024), shot(1, 512)]; [L.uCubeDay.value, L.uCubeDusk.value] = this.cubes.map(c => c.texture); const pm = new THREE.PMREMGenerator(r); this.env = pm.fromCubemap(this.cubes[0].texture).texture; pm.dispose();

    const world = this.world = new THREE.Group(), base = this.base = new THREE.Group(); base.rotation.y = city.tower.rotY; base.add(world); scene.add(base);
    const std = patch(new THREE.MeshStandardMaterial({ vertexColors: true, envMap: this.env }), U, { surf: true, tint: MADE, glow: 'outgoingLight += diffuseColor.rgb * (vec3(1.5, .98, .5) * vWork + vec3(1.5, .86, .4) * uNight * step(138.7, vAt.y) * exp((138.7 - vAt.y) / 7.));' }), twigs = LEAVES(), leaf = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: twigs, alphaTest: 0.4, alphaToCoverage: true }), U, { far: false, glow: 'outgoingLight += diffuseColor.rgb * (.36 + uNight * (vec3(.42, .37, .34) + vec3(.42, .26, .12) * exp(-max(0., vWorld.y) / 7.)));', // light through the leaves, and by dusk from the rooms behind and the lamps below; both sides are lit as the bush is round, and leaves drawn small keep their thickness
      tint: '\n#undef DOUBLE_SIDED\n{ vec2 q = fwidth(vMapUv) * 512.; diffuseColor.a *= 1. + .3 * max(0., log2(max(q.x, q.y))); } if (h1(floor(vWorld * 40.)) > smoothstep(1.5, 4., distance(vWorld, cameraPosition))) discard;' }); this.std = std;
    const shade = () => { const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = s => { s.uniforms.uP = U.uP; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + V_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + V_MOVE); }; return depth; }, depth = shade();
    const add = (g, m, parent = world, cast = true) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.castShadow = cast; x.receiveShadow = true; x.customDepthMaterial = depth; parent.add(x); return x; };
    const parts = build(); add(parts.solid, std); for (const g of [parts.leaf]) { g.setAttribute('uv', g.getAttribute('aSurf')); g.deleteAttribute('aSurf'); add(g, leaf).customDepthMaterial = shade(); } add(parts.glass, glassOf(U, L)); add(parts.clear, clearOf(U, L), world, false).renderOrder = 3;
    await new Promise(ok => setTimeout(ok)); if (!this.alive) return;
    this.add = add; this.lines = drawing(U); this.piles = piles(U); this.piles.material.uniforms.uInk.value.set('#f2f8f6'); this.earth = earth(); base.add(this.lines.g, this.earth, this.piles);
    this.lamp = new THREE.PointLight('#ffc182', 0, 70, 1.6); this.lamp.position.set(0, 3.4, 13); base.add(this.lamp);
    this.boxes = [A, B].map(b => { const h = level(b.top + 1), m = new THREE.Mesh(new THREE.BoxGeometry(b.x1 - b.x0, h, b.z1 - b.z0)); m.position.set((b.x0 + b.x1) / 2, h / 2, (b.z0 + b.z1) / 2); m.visible = false; base.add(m); return m; }); { const h = level(39), m = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, 4.8)); m.position.y = h / 2; m.visible = false; base.add(m); this.boxes.push(m); } // and the glass link between them
    this.pose(this.canvas.clientWidth || 1, this.canvas.clientHeight || 1); await r.compileAsync(scene, this.cam); if (!this.alive) return; this.open = true; // shaders first, off the main thread
    for (const p of [2, 3, 4.4, 6.5, 0.5]) { r.setSize(64, 64, false); this.p = p; this.draw(64, 64); await new Promise(ok => setTimeout(ok)); if (!this.alive) return; } this.p = this.want ?? 0; // every material once, small, so no chapter stutters when it is first reached
    this.seen.observe(this.canvas); this.size(); this.detail = false; this.whole = this.site().catch(e => console.warn('building site:', e)); // whole: the building site is there too
  }
  // the building site comes last, in the gaps between frames: the first picture does not need it
  async site() {
    const pause = () => new Promise(ok => window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 300 }) : setTimeout(ok, 16)); await pause(); const { works } = await import('./site.js'); if (!this.alive) return;
    const net = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, envMap: this.env }), this.U, { surf: true, tint: `${MADE} { vec2 m = abs(fract(vec2(vAt.x + vAt.z, vAt.y) / .14) - .5); float w = fwidth(vAt.y) / .14; diffuseColor.a = mix(mix(.22, .95, step(.36, max(m.x, m.y))), .34, smoothstep(.15, .5, w)); }`, glow: 'outgoingLight += diffuseColor.rgb * vec3(1.5, .98, .5) * vWork;' });
    const site = await works(this, { std: this.std, net, add: this.add, pause }); if (!this.alive) return site.dispose(); await this.r.compileAsync(site.all, this.cam, this.scene); if (!this.alive) return site.dispose();
    await site.send(() => this.draw()); if (!this.alive) return site.dispose(); this.works = site; this.shade = ''; this.detail = true; this.ask();
  }
  light(night) { this.sun.intensity = mix(4.4, 0.12, night); this.sun.color.set('#ffe6c4').lerp(new THREE.Color('#ff9a66'), night); this.hemi.intensity = mix(1.1, 0.6, night); this.hemi.color.set('#a9c8ec').lerp(new THREE.Color('#5b74a8'), night); this.hemi.groundColor.set('#8b8f8c').lerp(new THREE.Color('#2a2a38'), night); }
  // one sharpness, still or moving, so it is never seen to change. Big windows are capped by pixels drawn, not by pixel ratio
  sharp() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight, k = min(devicePixelRatio, 2, Math.sqrt(this.most / (w * h))); if (abs(k - this.r.getPixelRatio()) > 0.01) this.r.setPixelRatio(k); }
  // only a machine that goes on for a second or more with under 25 frames in one gets fewer pixels: once, while things move, and for good. One long frame, or other work on the machine for a moment, is no reason
  pace(gap) { if (gap > 250 || this.slow) return; this.lag = mix(this.lag ?? 16, min(gap, 100), 0.05); if (this.lag < 40) return; this.slow = true; this.most = max(LEAST, this.canvas.width * this.canvas.height / 2); this.L.uFine.value = this.small ? 1 : 2; }
  size() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return; const s = this.r.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) this.r.setSize(w, h, false); this.sharp(); if (this.frame) cancelAnimationFrame(this.frame); this.frame = 0; this.draw(); }
  ask() { if (this.frame || !this.alive || !this.open || !this.seenNow) return; const asked = performance.now(); this.frame = requestAnimationFrame(now => { this.frame = 0; this.pace(now - asked); this.sharp(); this.draw(); }); } // from being asked to being drawn: a slow finger is not a slow machine
  // 0 finished by day, 1 the drawing, 2 piles and raft, 3 the core, 4 the floors, 5 the glass, 6 finished at dusk, 7 the same from where you pick a floor
  making(p, leap = null) { this.want = clamp(p, 0, 7); if (this.want !== this.p || leap !== this.leap) { this.p = this.want; this.leap = leap; this.ask(); } return this; } // leap: straight from the finished tower by day (0) to the picker (1) or back, without building it
  place(...box) { if (String(box) !== String(this.box)) { this.box = box; this.ask(); } return this; } // the free part of the canvas, left, top, right, bottom in CSS pixels: whatever the chapter is about is fitted into it. The fifth: the words are beside the picture, so go close to the work
  turn(deg, tilt = this.tilt) { if (deg !== this.yaw || tilt !== this.tilt) { this.yaw = deg; this.tilt = tilt; this.ask(); } return this; } // round the tower, as far as you like, and a little over it: degrees on top of what the chapter says
  floor(n, ms = 350) { // 0 puts the lights back. One floor is lit and never more: the one you leave goes back in the same frame the new one lights
    if (n === this.pick.n) return this; const v = this.U.uPick.value, z = n ? max(0.5, v.z) : v.z; this.pick.n = n;
    if (n) { v.x = level(n) - 0.01; v.y = level(n + 1) - 0.01; } this.ease('floor', ms, k => { v.z = mix(z, n ? 1 : 0, k); }); return this;
  }
  press() { const v = this.U.uPick.value; this.ease('press', 260, k => { v.z = 1 + 0.7 * sin(PI * k); }); } // the lit floor answers a click
  hit(x, y) { // client pixels to a storey, 1 to 42, or 0 beside the tower. Three boxes, one for each block and one for the link, stand in for the whole of it
    if (!this.boxes) return 0; const b = this.canvas.getBoundingClientRect(), ray = this.ray ||= new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), this.cam); const h = ray.intersectObjects(this.boxes)[0]; return h ? clamp(floor(h.point.y / FH) + 1, 1, FLOORS) : 0;
  }
  // the pictures of a flat for its window, fetched once. fly() asks for them itself; asking sooner only means they are there from the start
  room(id) { const all = this.rooms ||= {}; return all[id] ||= Promise.all(['', '-frame'].map(async x => { const t = await new THREE.TextureLoader().loadAsync(new URL(`assets/arrive/${id}${x}.webp`, import.meta.url).href); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; this.r.initTexture(t); return t; })).catch(e => { delete all[id]; console.warn(e); return null; }); }
  // fly from wherever the camera is to the window of a flat, by dusk. Resolves in front of the glass, in the same task as the last frame. Needs no scroll position: whatever is not built yet finishes on the way
  // out: the same path the other way, from the window back to where the page has the camera
  fly(id, n, ms = 0, out = false) {
    if (out) { this.trip = null; this.p = this.want; this.floor(n, 0); this.pose(this.canvas.clientWidth, this.canvas.clientHeight); }
    const bay = bayOf(id), p0 = this.p, v = this.view, was = { ...v, h: v.h }, gap = bay.side + this.base.rotation.y - was.az, short = gap - round(gap / 2 / PI) * 2 * PI, long = ms || 1700 + 900 * abs(short) / PI, wait = 900 * abs(short) / PI / long; cancelAnimationFrame(this.frame); this.frame = 0; if (!out) this.floor(n, 350); this.L.uHome.value.set(bay.b.k, ...bay.panels, 0);
    const T = this.trip = { was, bay, round: short, wait, y: level(n) + ARRIVE.eye, k: +out, seen: 0, late: 0 }; let pics = null; this.L.uShown.value = 0; { const r = this.base.rotation.y; this.L.uBay.value.set(bay.x * cos(r) + bay.z * sin(r), bay.z * cos(r) - bay.x * sin(r), bay.side + r); } this.room(setOf(id, n)).then(p => { pics = p; T.late = p ? T.late : 1e9; if (p && this.trip === T) { if (out) T.seen = 1; [this.L.uRoom.value, this.L.uFrame.value] = p; this.L.uWalls.value.set(...roomOf(id)); } });
    return new Promise(done => { let last = 0; const step = now => {
      if (!this.alive || this.trip !== T) return done(); const dt = last ? min(100, now - last) : 0; T.k = clamp(T.k + (out ? -dt : dt) / long); if (pics) T.seen = min(1, T.seen + dt / 250); if (T.k === 1) T.late += dt; last = now; // a long frame or a hidden tab holds the flight up, it does not skip it
      if (out) { if (!T.k) { this.land(); return done(); } } else if (p0 <= 1) { this.p = p0 * (1 - smooth(0, 0.3, T.k)); this.eve = smooth(0, 0.5, T.k); } else if (p0 < 6) this.p = mix(p0, 6, smooth(0, 0.5, T.k)); this.L.uHome.value.w = smooth(0, 0.25, T.k);
      this.draw(); out || T.k < 1 || (T.seen < 1 && T.late < 1500) ? requestAnimationFrame(step) : done(); // on a slow line it waits a moment at the glass for the picture, then goes on without
    }; requestAnimationFrame(step); });
  }
  // or the flat comes out to you: the camera rises over that floor and looks down, and the flat, which is drawn on its own canvas over this one, slides out under it (above.js). deck: a promise of what walk.js gives to drive it. Resolves with the camera at rest; out: the same way back
  soar(id, n, deck, cut = false, back = false) {
    const bay = bayOf(id), r = this.base.rotation.y, az = bay.side + r, o = [sin(az), cos(az)], X = [bay.x * cos(r) + bay.z * sin(r), bay.z * cos(r) - bay.x * sin(r)], flat = FLATS[id]; cancelAnimationFrame(this.frame); this.frame = 0;
    if (back) { this.trip = null; this.p = this.want; this.pose(this.canvas.clientWidth, this.canvas.clientHeight); } const was = { ...this.view, h: this.view.h }; this.floor(n, cut ? 0 : 350);
    const end = (w, h) => { const e = rest(id, w, h), q = e.cx - middle(flat), z = e.slide - e.cz - 0.3; return { ...e, az: az + e.a, at: [X[0] - o[1] * q + o[0] * z, level(n), X[1] + o[0] * q + o[1] * z] }; }, gap = end(9, 9).az - was.az, round1 = gap - round(gap / 2 / PI) * 2 * PI;
    const T = this.trip = { was, end, round: round1, k: +back, s: +back, bay: { b: bay, X, o } }, long = back ? 600 + 220 * abs(round1) / PI : 640 + 360 * abs(round1) / PI; this.L.uHome.value.set(bay.b.k, ...bay.panels, 0); this.L.uShown.value = 0; let api = back ? deck : null; if (!back) deck.then(d => { api = d; }, () => { if (this.trip === T) T.lost = true; }); this.recess(id, n);
    return new Promise((done, no) => { let last = 0; const step = now => {
      if (!this.alive || this.trip !== T) return done(); if (T.lost) return no(new Error('the flat did not open')); const dt = last ? min(60, now - last) : 0; last = now;
      if (T.quit && !api) { T.k = cut ? 0 : max(0, T.k - dt / long); if (!T.k) { this.recess(); this.land(); return done(0); } } else if (cut) { if (api) T.k = T.s = +!back; } else if (back) { T.s = max(0, T.s - dt / 600); if (T.s < 0.72) T.k = max(0, T.k - dt / long); } else { T.k = min(1, T.k + dt / long); if (api && T.k > 0.34) T.s = min(1, T.s + dt / 640); }
      this.L.uHome.value.w = smooth(0, 0.25, T.k); this.draw(); if (api) api.pose(this.cam.matrixWorld.elements, this.cam.projectionMatrix.elements, T.slide * smooth(0, 1, T.s), T.turn * smooth(0.5, 1, T.s), smooth(0.35, 1, T.s), T.bay);
      if (back ? T.k > 0 || T.s > 0 : T.k < 1 || T.s < 1) return requestAnimationFrame(step); if (back) { this.recess(); this.land(); } done();
    }; requestAnimationFrame(step); });
  }
  hover(w, h, T = this.trip) { // the camera on its way up there: round to that side first, then nearer, and steeper all the time
    const { was, k } = T, e = T.end(w, h), c = this.cam, in1 = smooth(0.08, 1, k), az = was.az + T.round * smooth(0, 0.8, k), el = mix(was.el, e.el, smooth(0.1, 1, k)), d = was.dist * (e.d / was.dist) ** in1, at = was.at.map((x, i) => mix(x, e.at[i], smooth(0.02, 0.8, k))), f = Math.exp(mix(Math.log(was.f), Math.log(e.f), in1)), off = [mix(was.ox, e.ox, in1), mix(was.oy, e.oy, in1)]; T.slide = e.slide; T.turn = e.turn; T.px = f * FH / d;
    c.fov = Math.atan(h / 2 / f) * 360 / PI; c.aspect = w / h; c.zoom = 1; c.near = clamp(d * 0.1, 0.1, 20); c.setViewOffset(w, h, ...off, w, h); c.position.set(at[0] + sin(az) * cos(el) * d, at[1] + sin(el) * d, at[2] + cos(az) * cos(el) * d); c.lookAt(...at); c.updateMatrixWorld(); if (this.slot) this.slot.visible = T.s > 0;
  }
  recess(id, n) { // the dark place it came out of, laid over the front along its curve: a room without anything in it, drawn by the ray that would run into it
    if (this.slot) { this.slot.removeFromParent(); this.slot.geometry.dispose(); this.slot.material.dispose(); this.slot = null; } if (!id) return; const flat = FLATS[id], bay = bayOf(id), o = [sin(bay.side), cos(bay.side)], q = outline(flat), c = middle(flat), pos = [], own = [], at = ([x, z]) => [c - o[1] * (x - bay.x) + o[0] * (z - bay.z), -0.3 - o[0] * (x - bay.x) - o[1] * (z - bay.z)], P = ring(bay.b, -0.1), y0 = level(n) + 0.02, y1 = y0 + 2.9;
    P.forEach((a, i) => { let b = P[(i + 1) % P.length], u = at(a), v = at(b); if (min(u[1], v[1]) > 3) return; const cut = X => { const d = v[0] - u[0], t = (X - u[0]) / d; return abs(d) > 1e-6 && t > 0 && t < 1 ? t : null; }, ts = [0, cut(-0.3), cut(flat.w + 0.3), 1].filter(t => t !== null).sort((g, h) => g - h);
      for (let j = 1; j < ts.length; j++) { const [s, t] = [ts[j - 1], ts[j]], m = mix(u[0], v[0], (s + t) / 2); if (m < -0.3 || m > flat.w + 0.3) continue; const L = [mix(a[0], b[0], s), mix(a[1], b[1], s), ...at([mix(a[0], b[0], s), mix(a[1], b[1], s)])], R = [mix(a[0], b[0], t), mix(a[1], b[1], t), ...at([mix(a[0], b[0], t), mix(a[1], b[1], t)])]; for (const [e, y] of [[L, y0], [R, y0], [R, y1], [L, y0], [R, y1], [L, y1]]) { pos.push(e[0], y, e[1]); own.push(e[2], y - y0, e[3]); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3));
    this.slot = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uA: { value: new THREE.Vector3(-0.3, 0, -0.5) }, uB: { value: new THREE.Vector3(flat.w + 0.3, 2.9, flat.d + 0.3) }, uM: { value: new THREE.Vector4(o[0], o[1], bay.x, bay.z) }, uC: { value: new THREE.Vector2(c, y0) } },
      vertexShader: 'attribute vec3 own; uniform vec4 uM; uniform vec2 uC; varying vec3 v, e; void main() { v = own; vec3 p = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; e = vec3(uC.x - uM.y * (p.x - uM.z) + uM.x * (p.z - uM.w), p.y - uC.y, -0.3 - uM.x * (p.x - uM.z) - uM.y * (p.z - uM.w)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uA, uB; varying vec3 v, e; void main() { vec3 d = normalize(v - e), t = (mix(uA, uB, step(0.0, d)) - v) / d; float k = max(min(min(t.x, t.y), t.z), 0.0); vec3 h = v + d * k, c = t.y <= k + 1e-3 ? (d.y < 0.0 ? vec3(0.085, 0.09, 0.09) : vec3(0.04)) : t.z <= k + 1e-3 ? vec3(0.05, 0.054, 0.056) : vec3(0.062, 0.066, 0.068);
        gl_FragColor = vec4(c * (0.12 + 0.8 * exp(-max(h.z, 0.0) * 0.55)), 1.0);
        #include <colorspace_fragment>
      }` })); this.slot.frustumCulled = false; this.slot.visible = false; this.base.add(this.slot);
  }
  land() { this.trip = null; this.eve = 0; this.L.uHome.value.w = 0; this.p = this.want; this.size(); } // back to the page
  aloft(w, h, T = this.trip) { // the camera on its way: it circles a point that slides from the tower to the window, nearer by the same share every moment, and is square to the glass well before it gets there
    const { was, bay, y } = T, r = this.base.rotation.y, c = this.cam, k = clamp((T.k - T.wait) / (1 - T.wait)), on = smooth(0.16, 0.78, k), slide = smooth(0.1, 0.62, k), low = clamp(1 - y / 45);
    const at = [bay.x * cos(r) + bay.z * sin(r), y, bay.z * cos(r) - bay.x * sin(r)].map((x, i) => mix(was.at[i], x, slide)), az = was.az + T.round * smooth(0, T.wait + 0.4 * (1 - T.wait), T.k), el = was.el * (1 - on) + 0.3 * low * sin(PI * clamp((k - 0.15) / 0.75)) ** 2, d = was.dist * (RING / was.dist) ** smooth(0, 0.46, k) * (ARRIVE.away / RING) ** smooth(0.28, 1, k); // first round to the side the window is on, the short way, then in to RING (metres), which is inside the neighbours on every side, then to the glass. The neighbours on the way go down (ASIDE)
    const f = Math.exp(mix(Math.log(was.f), Math.log(h / 2 / Math.tan(ARRIVE.fov * PI / 360)), smooth(0, 0.6, k))), off = 1 - smooth(0, 0.55, k); T.px = f * FH / d; this.L.uShown.value = T.seen * smooth(40, 7, d); // first a lit window like the rest, then the room itself, its reflections clearing as you come up to it
    c.fov = Math.atan(h / 2 / f) * 360 / PI; c.aspect = w / h; c.zoom = 1; c.near = clamp(d * 0.1, 0.1, 20); c.setViewOffset(w, h, (was.ox + (w - was.w) / 2) * off, (was.oy + (h - was.h) / 2) * off, w, h);
    c.position.set(at[0] + sin(az) * cos(el) * d, at[1] + sin(el) * d, at[2] + cos(az) * cos(el) * d); c.lookAt(...at); c.updateMatrixWorld();
  }
  ease(key, ms, fn) { const id = {}; this.moves.set(key, id); const t0 = performance.now(), step = now => { if (this.moves.get(key) !== id || !this.alive) return; const k = ms ? clamp((now - t0) / ms) : 1; fn(1 - (1 - k) ** 3); this.ask(); if (k < 1) requestAnimationFrame(step); else this.moves.delete(key); }; ms ? requestAnimationFrame(step) : step(t0); }
  static mood(p) { return { paper: smooth(0.2, 0.9, p) * (1 - smooth(1.12, 1.5, p)), night: smooth(5.35, 5.65, p) }; } // for the page round it: how much paper, how much evening
  pose(w, h) {
    if (this.trip) return this.trip.end ? this.hover(w, h) : this.aloft(w, h); const i = min(6, floor(this.p)), k = this.leap ?? this.p - i, V = this.box && !this.box[4] ? UPRIGHT : VIEWS, [a, b] = this.leap === null ? [V[STEPS[i]], V[STEPS[i + 1]]] : [V.hero, V.pick], both = n => a[n].map((x, j) => mix(x, b[n][j], k)), at = both(0), box = both(4), el = (mix(a[2], b[2], k) + this.tilt) * PI / 180, dist = mix(a[3], b[3], k) * 1.42, c = this.cam, [X0, Y0, X1, Y1] = this.box || [0, 0, w, h];
    const stand = az => { c.position.set(at[0] + sin(az) * cos(el) * dist, max(1.7, at[1] + sin(el) * dist), at[2] + cos(az) * cos(el) * dist); c.lookAt(...at); c.updateMatrixWorld(); }, az = mix(a[1], b[1], k) * PI / 180;
    c.fov = 17; c.near = 20; c.aspect = w / h; c.zoom = 1; c.clearViewOffset(); c.updateProjectionMatrix(); stand(az); let fit = this.span(box, w, h); const g = max(0, 1 - abs(this.p - 2) * 1.2), slim = this.box && !this.box[4]; let most = Infinity; if ((g || slim) && this.yaw) { stand(az + this.yaw * PI / 180); const s = this.span(box, w, h); if (slim) most = (X1 - X0) / (s[2] - s[0]); fit = fit.map((x, j) => mix(x, s[j], g)); } const [x0, y0, x1, y1] = fit, // the tower keeps its size while you turn it, unless its broad side would run under the words of a narrow window. The hole is wide and lies to one side, so there the picture goes with it
      wide = (X1 - X0) / (x1 - x0), high = (Y1 - Y0) / (y1 - y0);
    // the whole box if it fits, but never so far away that the thing standing there turns into a speck. A close-up fills the picture anyway, so it may give way more
    this.tight = wide < high * 0.86; c.zoom = min(high, max(min(wide, most), (slim ? TALL : 0.5) * h / (y1 - y0) * (1 - g))); const ox = (x0 + x1 - w) / 2 * c.zoom + w / 2 - (X0 + X1) / 2, oy = (y0 + y1 - h) / 2 * c.zoom + h / 2 - (Y0 + Y1) / 2; c.setViewOffset(w, h, ox, oy, w, h); stand(az + this.yaw * PI / 180);
    this.view = { at, az: az + this.yaw * PI / 180, el, dist, f: h / 2 / Math.tan(8.5 * PI / 180) * c.zoom, ox, oy, w, h };
  }
  // where a box in the tower's own metres falls on the canvas, in CSS pixels: left, top, right, bottom
  span(b, w = this.canvas.clientWidth, h = this.canvas.clientHeight) { const r = this.base.rotation.y, v = new THREE.Vector3(), o = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < 8; i++) { const x = b[i & 1], z = b[4 + (i >> 2)]; v.set(x * cos(r) + z * sin(r), b[2 + (i >> 1 & 1)], z * cos(r) - x * sin(r)).project(this.cam); const X = (v.x + 1) / 2 * w, Y = (1 - v.y) / 2 * h; o[0] = min(o[0], X); o[1] = min(o[1], Y); o[2] = max(o[2], X); o[3] = max(o[3], Y); } return o; }
  // what is standing at this moment, crane included, on the canvas; null while there is only a hole in the ground
  standing() { const p = this.p; if (p > 1.2 && p < 2.8) return null; const top = p > 1.2 && p < 5.42 ? (this.works?.top() ?? 60) + 10 : TIP; return this.span([-17, 17, 0, top, -14, 14]); }
  // a slice of the tower, or the lit floor wherever its light is at this moment: [left, top, right, bottom] in CSS pixels, from whatever side you look. Top and bottom are read at the corner that sticks out most to that side: -1 left, 1 right
  mark(y0 = this.U.uPick.value.x, y1 = this.U.uPick.value.y, side = 1) { const on = BLADES.filter(b => y0 < level(b.top + 1) - 0.1).flatMap(b => [b.x0, b.x1].flatMap(x => [b.z0, b.z1].map(z => this.span([x, x, y0, y1, z, z])))).sort((a, b) => a[0] - b[0]), e = on.at(side < 0 ? 0 : -1); return [on[0][0], e[1], on.at(-1)[2], e[3]]; }
  girth() { const w = this.canvas.clientWidth, v = new THREE.Vector3(0, 74, 0).project(this.cam), x = (v.x + 1) / 2 * w, r = 22.4 * (this.view.f / this.view.dist); return [x - r, x + r]; } // left and right of all the room it takes while it is turned
  draw(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    if (!this.open || !w || !h) return; const p = this.p, U = this.U, eve = this.eve || 0, { night: late, paper } = Tower.mood(p), night = this.leap ?? max(late, eve), q = p < 1 ? END : min(p, END);
    U.uP.value = q; U.uWipe.value = p < 1 && p > 0 ? mix(TIP + 4, -8, clamp((p - 0.04) / 0.86)) : 999; U.uNight.value = night; U.uPaper.value = paper; this.L.uLit.value = this.leap ?? max(eve, smooth(5.58, 6, p)); this.light(night); this.sun.intensity *= 1 - 0.45 * paper; this.r.toneMappingExposure = mix(0.92 + 0.28 * paper, 1.3, night * (1 - this.L.uShown.value)); this.std.envMapIntensity = mix(0.95, 0.42, night); this.lamp.intensity = night * 46;
    this.pose(w, h); const D = this.lines, show = p < 1 ? (p > 0.03 ? 1 : 0) : 1 - smooth(1.1, 1.4, p), u = D.lines.material.uniforms, d = D.dims.material.uniforms, px = this.r.getPixelRatio(); D.g.visible = show > 0; u.uShow.value = show; u.uFrom.value = d.uFrom.value = p < 1 ? U.uWipe.value : -999;
    const face = cos(this.yaw * PI / 180), plain = smooth(0.04, 0.3, abs(face)), side = face < 0 ? -1 : 1; D.turn.rotation.y = this.yaw * PI / 180; D.dims.scale.x = side; d.uShow.value = show * plain; D.words.forEach(m => { m.visible = !this.tight; m.position.x = m.userData.x * side; m.material.opacity = (p < 1 ? smooth(0.78, 0.96, p) : show) * plain; }); // seen from behind, the two blades have changed places, and so have their measures
    const s = smooth(1.3, 1.5, p) * (1 - smooth(2.2, 2.45, p)), v = this.piles.material.uniforms; this.piles.visible = this.earth.visible = s > 0; v.uShow.value = s * 0.9; this.earth.material.opacity = s; U.uAside.value.set(mix(24, 48, s), 1 - s); for (const x of [u, d, v]) x.uSize.value.set(w, h).multiplyScalar(px);
    this.world.visible = p !== 1;
    const key = q.toFixed(4) + this.world.visible + (this.works ? this.works.set(q) : ''); /* only what moves a shadow */ if (key !== this.shade) { this.shade = key; this.r.shadowMap.needsUpdate = true; }
    let tall = this.trip?.px; if (!tall) { const one = this.span([0, 0, 70, 70 + FH, 0, 0]); tall = one[3] - one[1]; } U.uHalo.value = clamp(1.5 - tall / 17, this.trip ? 0 : 0.12, 1); this.r.render(this.scene, this.cam); { const k = night * (1 - paper) * (1 - this.L.uShown.value) * 0.5; if (k > 0.01 && !this.small) (this.bleed ||= new Bleed(this.r)).draw(k); } this.after?.();
  }
  async still(w, h, cx = 0.5) { await this.ready; const r = this.r, was = this.box; r.setPixelRatio(1); r.setSize(w, h, false); this.box = [w * cx - h, h * 0.07, w * cx + h, h * 0.93]; this.draw(w, h); const b = await new Promise(ok => this.canvas.toBlob(ok, 'image/webp', 0.86)); this.box = was; this.size(); return b; } // cx: how far across the picture the tower stands
  dispose() { this.alive = false; this.works?.dispose(); cancelAnimationFrame(this.frame); this.seen.disconnect(); this.sight.disconnect(); this.scene.traverse(o => { o.geometry?.dispose(); if (o.material) { for (const v of Object.values(o.material)) v?.isTexture && v.dispose(); o.material.dispose(); } }); this.cubes?.forEach(c => c.dispose()); this.env?.dispose(); this.bleed?.dispose(); this.r.dispose(); }
}
